import { useEffect, useRef } from 'react';
import { supabase } from '@/utils/supabase';
import { presentLocalAlert, registerPushToken } from '@/utils/notifications';
import { useAuth } from '@/providers/AuthProvider';
import { residentMessage } from '@/utils/agency';

const STAFF = ['admin', 'staff', 'responder'];

export default function ResidentAlertBridge() {
  const { user, userProfile } = useAuth();
  const ready = useRef(false);

  useEffect(() => {
    if (!user) return;
    registerPushToken(user.id);
    ready.current = true;

    const channel = supabase
      .channel(`alerts-${user.id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'incidents',
        filter: `reported_by=eq.${user.id}`,
      }, (payload) => {
        const next = payload.new as {
          status?: string;
          incident_type?: string;
          assigned_agency?: string | null;
          responder_status?: string | null;
        };
        const prev = payload.old as { status?: string; responder_status?: string | null; assigned_agency?: string | null };
        const agency = next.assigned_agency || 'MDRRMO';
        const type = next.incident_type || 'Emergency';
        if (next.assigned_agency && next.assigned_agency !== prev?.assigned_agency) {
          presentLocalAlert(`${agency} has been dispatched`, `${type}: your report was assigned to ${agency}.`);
          return;
        }
        if (next.status === 'resolved' && prev?.status !== 'resolved') {
          presentLocalAlert('Report resolved', `${type} is now resolved.`);
          return;
        }
        if (next.responder_status && next.responder_status !== prev?.responder_status) {
          const message = residentMessage(next.responder_status, agency, type);
          if (message) presentLocalAlert(message[0], message[1]);
          return;
        }
        if (next.status === 'responding' && prev?.status !== 'responding') {
          presentLocalAlert(`${agency} is responding`, `${type} unit is on the way.`);
        }
      })
      .subscribe();

    let staffChannel: ReturnType<typeof supabase.channel> | null = null;
    if (userProfile?.role === 'responder' && userProfile.agency) {
      const agency = userProfile.agency;
      staffChannel = supabase
        .channel(`agency-dispatch-${user.id}`)
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'incidents',
          filter: `assigned_agency=eq.${agency}`,
        }, (payload) => {
          const next = payload.new as { incident_type?: string; responder_status?: string; priority_level?: string };
          const prev = payload.old as { assigned_agency?: string | null; responder_status?: string | null };
          const newlyDispatched =
            prev?.assigned_agency !== agency ||
            (next.responder_status === 'dispatched' && prev?.responder_status !== 'dispatched');
          if (newlyDispatched) {
            presentLocalAlert(
              `New ${agency} dispatch${next.priority_level ? ` · ${next.priority_level}` : ''}`,
              `${next.incident_type || 'Emergency'} — open GORESQ to accept.`,
            );
          }
        })
        .subscribe();
    } else if (userProfile && STAFF.includes(userProfile.role)) {
      staffChannel = supabase
        .channel(`staff-sos-${user.id}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'incidents',
        }, (payload) => {
          const next = payload.new as { incident_type?: string; reported_by?: string };
          if (next.reported_by === user.id) return;
          presentLocalAlert('New SOS', `${next.incident_type || 'Emergency'} report received.`);
        })
        .subscribe();
    }

    return () => {
      supabase.removeChannel(channel);
      if (staffChannel) supabase.removeChannel(staffChannel);
    };
  }, [user, userProfile?.role, userProfile?.agency]);

  return null;
}
