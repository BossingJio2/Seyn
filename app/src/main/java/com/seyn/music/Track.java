package com.seyn.music;
import android.net.Uri;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import org.json.JSONObject;
final class Track {
 final String id,title,artist,art;final long seconds;
 Track(String id,String title,String artist,String art,long seconds){this.id=id;this.title=title==null?"Unknown title":title;this.artist=artist==null?"Unknown artist":artist;this.art=art==null?"":art;this.seconds=seconds;}
 MediaItem item(){MediaMetadata.Builder meta=new MediaMetadata.Builder().setTitle(title).setArtist(artist).setIsPlayable(true);if(NetworkPolicy.allowed(art))meta.setArtworkUri(Uri.parse(art));return new MediaItem.Builder().setMediaId(id).setUri("seyn://track/"+id).setMediaMetadata(meta.build()).build();}
 JSONObject json(){JSONObject o=new JSONObject();try{o.put("id",id);o.put("title",title);o.put("artist",artist);o.put("art",art);o.put("seconds",seconds);}catch(Exception ignored){}return o;}
 static Track from(JSONObject o){return new Track(o.optString("id"),o.optString("title"),o.optString("artist"),o.optString("art"),o.optLong("seconds"));}
 static Track from(MediaItem i){MediaMetadata m=i.mediaMetadata;return new Track(i.mediaId,String.valueOf(m.title),String.valueOf(m.artist),m.artworkUri==null?"":m.artworkUri.toString(),0);}
}
