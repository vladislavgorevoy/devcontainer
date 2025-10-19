
module.exports = {
  extends: [
    'stylelint-config-standard',
    'stylelint-config-standard-scss'
  ],
  plugins: [
    'stylelint-order'
  ],
  rules: {
    'at-rule-no-unknown': null,
    'scss/at-rule-no-unknown': true,
    'selector-class-pattern': null,
    'no-descending-specificity': null,
    'property-no-vendor-prefix': null,
    'value-no-vendor-prefix': null,
    'no-empty-source': null,
    'block-no-empty': null,
    'color-hex-length': 'long',
    'order/properties-alphabetical-order': true,
    'scss/comment-no-empty': null,
    'scss/dollar-variable-pattern': null,
    'scss/at-mixin-pattern': null,
    'scss/at-function-pattern': null
  },
  ignoreFiles: [
    '**/node_modules/**',
    '**/vendor/**',
    '**/dist/**',
    '**/build/**'
  ]
}
