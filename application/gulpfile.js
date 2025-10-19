import gulp from 'gulp';
import colors from 'ansi-colors';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import babel from 'gulp-babel';
import browserSync from 'browser-sync';
import autoprefixer from 'gulp-autoprefixer';
import uglify from 'gulp-uglify';
import sourcemaps from 'gulp-sourcemaps';
import rigger from 'gulp-rigger';
import cleanCSS from 'gulp-clean-css';
import { deleteAsync as del } from 'del';
import dartSass from 'sass';
import gulpSass from 'gulp-sass';
import log from 'fancy-log';
import plumber from 'gulp-plumber';
import stylelint from 'stylelint';
import imagemin from 'gulp-imagemin';
import imageminMozjpeg from 'imagemin-mozjpeg';
import imageminOptipng from 'imagemin-optipng';
import imageminSvgo from 'imagemin-svgo';

const sass = gulpSass(dartSass);
const server = browserSync.create();
const argv = yargs(hideBin(process.argv)).argv;

// === Пути сборки ===
const path = {
  build: {
    html: 'resources/frontend/build/',
    js: 'resources/frontend/build/assets/js/',
    css: 'resources/frontend/build/assets/css/',
    img: 'resources/frontend/build/assets/img/'
  },
  production: {
    html: 'public/',
    js: 'public/assets/js/',
    css: 'public/assets/css/',
    img: 'public/assets/img/'
  },
  pack: {
    js: 'assets/js/',
    css: 'assets/css/',
    img: 'assets/img/'
  },
  src: {
    html: 'resources/frontend/src/*.html',
    js: 'resources/frontend/src/js/app.js',
    sass: 'resources/frontend/src/sass/app.scss',
    img: 'resources/frontend/src/img/**/*.*'
  },
  watch: {
    html: 'resources/frontend/src/**/*.html',
    js: 'resources/frontend/src/js/**/*.js',
    sass: 'resources/frontend/src/sass/**/*.scss',
    img: 'resources/frontend/src/img/**/*.*'
  },
  cleandest: 'resources/frontend/build/*'
};

// === Обработчик ошибок с цветным выводом ===
const errorHandler = (type) => plumber({
  errorHandler: function (err) {
    log.error(colors.red(`[${type} Error]`), err.message);
    this.emit('end');
  }
});

// === Линтинг SCSS ===
const lintSass = async () => {
  console.log(colors.blue('Linting Sass files...'));

  const result = await stylelint.lint({
    files: path.watch.sass,
    configFile: '.stylelintrc.js',
    formatter: 'string'
  });

  if (result.output) {
    console.log(result.output);
    if (result.errored) {
      console.log(colors.yellow('Stylelint finished with warnings'));
    } else {
      console.log(colors.green('Stylelint passed without errors'));
    }
  }
};

// === Сборка CSS: Sass → Autoprefixer → Minify ===
const buildSass = () => {
  console.log(colors.green('Building Sass...'));

  return gulp.src(path.src.sass)
    .pipe(errorHandler('Sass'))
    .pipe(sourcemaps.init())
    .pipe(sass().on('error', sass.logError))
    .pipe(autoprefixer())
    .pipe(cleanCSS({ level: { 1: { specialComments: 0 } } }))
    .pipe(sourcemaps.write('.'))
    .pipe(gulp.dest(path.build.css))
    .pipe(server.stream())
    .on('end', () => console.log(colors.cyan('Sass built and minified.')));
};

// === Сборка HTML (с поддержкой вставки через rigger) ===
const buildHtml = () => {
  console.log(colors.green('Building HTML...'));

  return gulp.src(path.src.html)
    .pipe(errorHandler('HTML'))
    .pipe(rigger())
    .pipe(gulp.dest(path.build.html))
    .pipe(server.stream())
    .on('end', () => console.log(colors.cyan('HTML built.')));
};

// === Сборка JS: объединение → Babel → минификация ===
const buildJs = () => {
  console.log(colors.green('Building JavaScript...'));

  return gulp.src(path.src.js)
    .pipe(errorHandler('JavaScript'))
    .pipe(rigger()) // Поддержка вставки файлов: //= partial.js
    .pipe(sourcemaps.init())
    .pipe(babel({
      presets: [
        ['@babel/preset-env', {
          targets: '> 1%, last 2 versions',
          modules: false
        }]
      ]
    }))
    .pipe(uglify().on('error', (err) => {
      log.error(colors.red('Uglify Error:'), err.message);
      return this.emit('end');
    }))
    .pipe(sourcemaps.write('.'))
    .pipe(gulp.dest(path.build.js))
    .pipe(server.stream())
    .on('end', () => console.log(colors.cyan('JS built and minified.')));
};

// === Оптимизация изображений ===
const buildImage = () => {
  console.log(colors.green('Optimizing images...'));

  return gulp.src(path.src.img)
    .pipe(errorHandler('ImageMin'))
    .pipe(imagemin([
      imageminMozjpeg({ quality: 85, progressive: true }),
      imageminOptipng({ optimizationLevel: 5 }),
      imageminSvgo({
        plugins: [
          { name: 'removeViewBox', active: false },
          { name: 'removeUselessStrokeAndFill', active: false }
        ]
      })
    ]))
    .pipe(gulp.dest(path.build.img))
    .pipe(server.stream())
    .on('end', () => console.log(colors.cyan('Images optimized.')));
};

// === Очистка build и public ===
const runClean = () => {
  console.log(colors.magenta('Cleaning build and public folders...'));
  return del([
    path.cleandest,
    'public/**/*',
    '!public/index.php'
  ]);
};

// === Запуск локального сервера ===
const runServer = (done) => {
  server.init({
    server: {
      baseDir: path.build.html,
      serveStaticOptions: {
        extensions: ['html']
      }
    },
    host: '0.0.0.0', // Для Docker
    port: 8000,
    open: false, // Не пытаться открыть браузер
    notify: false
  });
  console.log(colors.yellow('Server started at http://0.0.0.0:8000'));
  done();
};

// === Перезагрузка браузера ===
const reloadServer = (done) => {
  server.reload();
  done();
};

// === Отслеживание изменений ===
const runWatch = () => {
  console.log(colors.cyan('Watching for changes...'));
  gulp.watch(path.watch.html, gulp.series(buildHtml, reloadServer));
  gulp.watch(path.watch.js, buildJs);
  gulp.watch(path.watch.sass, gulp.series(lintSass, buildSass));
  gulp.watch(path.watch.img, buildImage);
};

// === Production-сборка с режимом --pack ===
const buildProduction = (done) => {
  const themeName = argv.theme;
  const isPackMode = !!argv.pack;
  const validName = /^[a-zA-Z0-9_]+$/;

  if (!themeName) {
    console.error(colors.red('Error: --theme is required!'));
    console.log(colors.magenta('Usage: gulp production --theme mytheme [--pack]'));
    return done(new Error('Theme name is required'));
  }

  if (!validName.test(themeName)) {
    console.error(colors.red('Error: Invalid theme name. Use letters, numbers, underscore.'));
    return done(new Error('Invalid theme name'));
  }

  const dest = isPackMode ? `resources/themes/${themeName}/` : 'resources/themes/';
  const folders = isPackMode ? path.pack : { js: '', css: '', img: '' };

  console.log(colors.green(`Building production to: ${dest}`));
  console.log(colors.cyan(`Mode: ${isPackMode ? 'Package' : 'Flat'}`));

  const copyHtml = () => gulp.src(`${path.build.html}*.html`).pipe(gulp.dest(dest));
  const copyJs = () => gulp.src(`${path.build.js}**/*.*`).pipe(gulp.dest(`${dest}${folders.js}`));
  const copyCss = () => gulp.src(`${path.build.css}**/*.*`).pipe(gulp.dest(`${dest}${folders.css}`));
  const copyImg = () => gulp.src(`${path.build.img}**/*.*`).pipe(gulp.dest(`${dest}${folders.img}`));

  return gulp.series(runClean, gulp.parallel(copyHtml, copyJs, copyCss, copyImg))(done);
};

// === Основные задачи ===
const buildTasks = gulp.parallel(buildHtml, buildSass, buildJs, buildImage);
const build = gulp.series(runClean, lintSass, buildTasks);
const dev = gulp.series(build, gulp.parallel(runServer, runWatch));

// === Экспорт задач ===
export {
  buildSass,
  buildHtml,
  buildJs,
  buildImage,
  runClean as clean,
  build,
  runWatch as watch,
  runServer as server,
  buildProduction as production
};

export default dev;
