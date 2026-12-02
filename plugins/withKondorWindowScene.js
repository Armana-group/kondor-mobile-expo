const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const SCENE_CLASS = 'KondorWindowScene';
const LEGACY_STARTUP = /#if os\(iOS\) \|\| os\(tvOS\)\r?\n[ \t]+window = UIWindow\(frame: UIScreen\.main\.bounds\)\r?\n[ \t]+factory\.startReactNative\([\s\S]*?launchOptions: launchOptions\)\r?\n#endif/;

const SCENE_DELEGATE = `
@objc(${SCENE_CLASS})
final class ${SCENE_CLASS}: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  private var appDelegate: AppDelegate? {
    UIApplication.shared.delegate as? AppDelegate
  }

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connection: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
          let delegate = appDelegate,
          let factory = delegate.reactNativeFactory else { return }

    let sceneWindow = UIWindow(windowScene: windowScene)
    window = sceneWindow
    delegate.window = sceneWindow

    var options = delegate.reactNativeLaunchOptions
    if let url = connection.urlContexts.first?.url {
      options[.url] = url
    } else if let activity = connection.userActivities.first {
      options[.userActivityDictionary] = [
        UIApplication.LaunchOptionsKey.userActivityType.rawValue: activity.activityType,
        "UIApplicationLaunchOptionsUserActivityKey": activity,
      ]
    }
    factory.startReactNative(withModuleName: "main", in: sceneWindow, launchOptions: options)
  }

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    for context in contexts {
      _ = appDelegate?.application(UIApplication.shared, open: context.url, options: [:])
    }
  }

  func scene(_ scene: UIScene, continue activity: NSUserActivity) {
    _ = appDelegate?.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
  }

  func sceneDidBecomeActive(_ scene: UIScene) {
    appDelegate?.applicationDidBecomeActive(UIApplication.shared)
  }

  func sceneWillResignActive(_ scene: UIScene) {
    appDelegate?.applicationWillResignActive(UIApplication.shared)
  }

  func sceneWillEnterForeground(_ scene: UIScene) {
    appDelegate?.applicationWillEnterForeground(UIApplication.shared)
  }

  func sceneDidEnterBackground(_ scene: UIScene) {
    appDelegate?.applicationDidEnterBackground(UIApplication.shared)
  }
}
`;

module.exports = function withKondorWindowScene(config) {
  config = withAppDelegate(config, (mod) => {
    const { contents, language } = mod.modResults;
    if (contents.includes(`@objc(${SCENE_CLASS})`)) return mod;
    if (language !== 'swift' || !LEGACY_STARTUP.test(contents)) {
      throw new Error('Kondor scene support expects the Expo 56 Swift AppDelegate template.');
    }
    mod.modResults.contents = contents
      .replace('  var window: UIWindow?', '  var window: UIWindow?\n  var reactNativeLaunchOptions: [UIApplication.LaunchOptionsKey: Any] = [:]')
      .replace(LEGACY_STARTUP, '    reactNativeLaunchOptions = launchOptions ?? [:]') + SCENE_DELEGATE;
    return mod;
  });

  return withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [{
          UISceneConfigurationName: 'Kondor',
          UISceneDelegateClassName: SCENE_CLASS,
        }],
      },
    };
    return mod;
  });
};
