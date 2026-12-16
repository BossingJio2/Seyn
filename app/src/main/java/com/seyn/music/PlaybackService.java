package com.seyn.music;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import androidx.media3.common.*;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.*;
import androidx.media3.datasource.okhttp.OkHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.session.*;
@UnstableApi
public final class PlaybackService extends MediaSessionService {
 private MediaSession session;
 @Override public void onCreate(){super.onCreate();Catalog.init();
  OkHttpDataSource.Factory http=new OkHttpDataSource.Factory(Catalog.HTTP).setUserAgent("Seyn/2.0");
  ResolvingDataSource.Factory source=new ResolvingDataSource.Factory(http,spec->{Uri u=spec.uri;if(!"seyn".equals(u.getScheme())||!"track".equals(u.getHost()))throw new java.io.IOException("Unsupported media source");return spec.withUri(Uri.parse(Catalog.stream(u.getLastPathSegment())));});
  ExoPlayer player=new ExoPlayer.Builder(this).setMediaSourceFactory(new DefaultMediaSourceFactory(source)).build();
  player.setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(),true);player.setHandleAudioBecomingNoisy(true);player.setWakeMode(C.WAKE_MODE_NETWORK);
  PendingIntent activity=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  session=new MediaSession.Builder(this,player).setSessionActivity(activity).build();
 }
 @Override public MediaSession onGetSession(MediaSession.ControllerInfo info){return session;}
 @Override public void onDestroy(){if(session!=null){session.getPlayer().release();session.release();session=null;}super.onDestroy();}
}
