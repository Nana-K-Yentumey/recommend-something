// app.json holds the settings. This only adds the path a web build is served
// from, which on GitHub Pages is the repository's name.
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.WEB_BASE_PATH ?? "" },
});
