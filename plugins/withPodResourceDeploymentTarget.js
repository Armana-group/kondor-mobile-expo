const { CodeGenerator, withPodfile } = require('expo/config-plugins');

module.exports = function withPodResourceDeploymentTarget(config) {
  return withPodfile(config, (mod) => {
    // CocoaPods can keep older deployment targets on non-executable resource bundles.
    // Xcode validates those targets even when the bundle contains only resources.
    mod.modResults.contents = CodeGenerator.mergeContents({
      tag: 'kondor-pod-resource-deployment-target',
      src: mod.modResults.contents,
      anchor: /^  post_install do \|installer\|\s*$/m,
      offset: 1,
      comment: '#',
      newSrc: [
        "    application_deployment_target = podfile_properties.fetch('ios.deploymentTarget')",
        '    installer.pods_project.native_targets.each do |pod_target|',
        "      next unless pod_target.product_type == 'com.apple.product-type.bundle'",
        '      pod_target.build_configurations.each do |configuration|',
        "        current = configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET']",
        "        next unless current && current.match?(/\u005cA[0-9.]+\u005cz/)",
        '        if Gem::Version.new(current) < Gem::Version.new(application_deployment_target)',
        "          configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = application_deployment_target",
        '        end',
        '      end',
        '    end',
      ].join('\n'),
    }).contents;
    return mod;
  });
};
