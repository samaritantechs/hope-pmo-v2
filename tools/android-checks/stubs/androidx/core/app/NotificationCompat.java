package androidx.core.app;
import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
/** A stand-in with the signatures of androidx.core 1.13.1, for a compile check only. */
public class NotificationCompat {
    public static final int PRIORITY_MIN = -2, PRIORITY_HIGH = 1, DEFAULT_ALL = -1;
    public abstract static class Style {}
    public static class BigTextStyle extends Style { public BigTextStyle bigText(CharSequence cs) { return this; } }
    public static class Builder {
        public Builder(Context c, String channel) {}
        public Builder setSmallIcon(int i) { return this; }
        public Builder setContentTitle(CharSequence c) { return this; }
        public Builder setContentText(CharSequence c) { return this; }
        public Builder setPriority(int p) { return this; }
        public Builder setSilent(boolean b) { return this; }
        public Builder setOnlyAlertOnce(boolean b) { return this; }
        public Builder setShowWhen(boolean b) { return this; }
        public Builder setOngoing(boolean b) { return this; }
        public Builder setContentIntent(PendingIntent p) { return this; }
        public Builder setStyle(Style s) { return this; }
        public Builder setAutoCancel(boolean b) { return this; }
        public Builder setDefaults(int d) { return this; }
        public Builder setWhen(long w) { return this; }
        public Notification build() { return null; }
    }
}
