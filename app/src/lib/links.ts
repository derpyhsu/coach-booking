import * as WebBrowser from 'expo-web-browser';

import { API_URL } from './api';

/** The public privacy policy, served by the API server (Google Play links it too). */
export const PRIVACY_URL = `${API_URL}/privacy`;

/** Opens the privacy policy in an in-app browser. */
export function openPrivacy() {
  WebBrowser.openBrowserAsync(PRIVACY_URL).catch(() => {});
}
