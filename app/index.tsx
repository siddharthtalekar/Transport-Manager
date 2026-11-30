import { Redirect } from 'expo-router';

/** Root `/` route — immediately redirects to the Home/Farmers tab */
export default function Index() {
  return <Redirect href="/(tabs)/farmers" />;
}
