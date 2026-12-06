import { useAuth } from '@/providers/AuthProvider';
import ResidentDashboard from '@/components/ResidentDashboard';
import AdminDashboard from '@/components/AdminDashboard';
import ResponderDashboard from '@/components/ResponderDashboard';
import { View, ActivityIndicator } from 'react-native';

export default function DashboardScreen() {
  const { userProfile, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0b3b8c" />
      </View>
    );
  }

  if (userProfile?.role === 'admin') {
    return <AdminDashboard />;
  }

  if (userProfile?.role === 'responder') {
    return <ResponderDashboard />;
  }

  return <ResidentDashboard />;
}
