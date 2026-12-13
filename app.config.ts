import type { ConfigContext, ExpoConfig } from 'expo/config';

// Static settings live in app.json; this file only adds what needs env vars.
// app.json cannot read process.env, so the Google Maps key is wired in here.
//
// iOS uses Apple Maps: no key needed.
// Android uses Google Maps: Expo Go works without a key, store builds need one.
const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'Rondhe',
  slug: config.slug ?? 'rondhe',
  plugins: [
    ...(config.plugins ?? []),
    ...(androidGoogleMapsApiKey
      ? [['react-native-maps', { androidGoogleMapsApiKey }] as [string, object]]
      : []),
  ],
});
