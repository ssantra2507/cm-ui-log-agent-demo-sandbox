'use strict';

const webpack = require('webpack');

/**
 * Custom webpack configuration
 */
module.exports = {
  plugins: [new webpack.ContextReplacementPlugin(/moment[/\\]locale$/, /en-us/)],
};
