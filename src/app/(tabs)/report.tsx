import { useAuth } from '@/providers/AuthProvider';
import SosEmergencyScreen from '@/components/SosEmergencyScreen';
import AdminReportsList from '@/components/AdminReportsList';
import ResponderTasks from '@/components/ResponderTasks';
import { View, ActivityIndicator } from 'react-native';

export default function ReportScreen() {
  const { userProfile, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0b3b8c" />
      </View>
    );
  }

  if (userProfile?.role === 'admin') {
    return <AdminReportsList />;
  }

  if (userProfile?.role === 'responder') {
    return <ResponderTasks />;
  }

  return <SosEmergencyScreen />;
}
