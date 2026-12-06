import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { pushLiveNotification } from '../store/notificationSlice';

export const useSocket = () => {
  const userId = useSelector((s) => s.auth.user?._id);
  const dispatch = useDispatch();

  useEffect(() => {
    if (!userId) return undefined;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const socket = io(socketUrl, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on('notification:new', (notif) => {
      dispatch(pushLiveNotification(notif));
      toast(notif.title, { icon: '🔔' });
    });

    socket.on('booking:status_updated', (payload) => {
      toast.success(`Booking status updated: ${payload.status}`);
    });

    return () => {
      socket.disconnect();
    };
  }, [userId, dispatch]);
};
