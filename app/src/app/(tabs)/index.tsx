// The app opens on My Drawer. (The website's About page isn't part of the app.)
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/drawer" />;
}
