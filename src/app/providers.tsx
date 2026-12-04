"use client";

import React from "react";
import { Provider, useDispatch, useSelector } from "react-redux";
import { JobsProvider, useJobs } from "@/context/JobsContext";
import Notification from "@/components/Notification";
import store from "@/store";
import { uiActions } from "@/store/reducers/ui-slice";

function NotificationConsumer() {
  const dispatch = useDispatch<typeof store.dispatch>();
  const reduxNotification = useSelector(
    (state: ReturnType<typeof store.getState>) => state.ui.notification,
  );
  const { notification, hideNotification } = useJobs();
  if (!notification && !reduxNotification) return null;

  return (
    <>
      {notification && (
        <Notification
          status={notification.status}
          title={notification.title}
          message={notification.message}
          onClose={hideNotification}
        />
      )}
      {reduxNotification && (
        <Notification
          status={reduxNotification.status}
          title={reduxNotification.title}
          message={reduxNotification.message}
          onClose={() => dispatch(uiActions.hideNotification())}
        />
      )}
    </>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <JobsProvider>
        {children}
        <NotificationConsumer />
      </JobsProvider>
    </Provider>
  );
}
