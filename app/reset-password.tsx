import { useLocalSearchParams } from 'expo-router';

import { ResetPasswordView } from '../src/features/account';

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();

  return <ResetPasswordView token={token} />;
}
