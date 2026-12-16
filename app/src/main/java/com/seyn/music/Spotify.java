package com.seyn.music;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import org.json.*;

public final class Spotify {
 public static final String REDIRECT="com.seyn.music://callback";
 private static final String SCOPES="user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing user-library-read user-library-modify playlist-read-private playlist-read-collaborative";
 private final SharedPreferences prefs;
 private volatile String token=""; private String refresh=""; private long expires=0,backoff=0;
 public Spotify(Context c){prefs=c.getSharedPreferences("spotify_config",Context.MODE_PRIVATE);}
 public String client(){return prefs.getString("client","");}
 public synchronized void configure(String id){if(!id.equals(client())){logout();prefs.edit().putString("client",id).apply();}}
 public boolean connected(){return !token.isEmpty();}
 public synchronized void logout(){token="";refresh="";expires=0;backoff=0;prefs.edit().remove("state").remove("verifier").remove("auth_time").apply();}
 public synchronized Uri authorize(){if(!Pkce.clientId(client()))throw new IllegalStateException("Enter your Spotify Client ID first.");String state=Pkce.random(),v=Pkce.random();prefs.edit().putString("state",state).putString("verifier",v).putLong("auth_time",System.currentTimeMillis()).commit();
 return Uri.parse("https://accounts.spotify.com/authorize").buildUpon().appendQueryParameter("client_id",client()).appendQueryParameter("response_type","code").appendQueryParameter("redirect_uri",REDIRECT).appendQueryParameter("code_challenge_method","S256").appendQueryParameter("code_challenge",Pkce.challenge(v)).appendQueryParameter("state",state).appendQueryParameter("scope",SCOPES).build();}
 public synchronized void accept(Uri uri)throws Exception{if(uri==null||!"com.seyn.music".equals(uri.getScheme())||!"callback".equals(uri.getHost()))throw new IOException("Invalid callback");String state=prefs.getString("state",""),v=prefs.getString("verifier","");if(state.isEmpty()||!state.equals(uri.getQueryParameter("state"))||System.currentTimeMillis()-prefs.getLong("auth_time",0)>900000)throw new IOException("Login expired or invalid. Start again.");prefs.edit().remove("state").remove("verifier").remove("auth_time").commit();String code=uri.getQueryParameter("code");if(code==null||code.isEmpty())throw new IOException("Spotify authorization was declined.");acceptToken(request("POST","https://accounts.spotify.com/api/token",null,"grant_type=authorization_code&client_id="+Pkce.enc(client())+"&code="+Pkce.enc(code)+"&redirect_uri="+Pkce.enc(REDIRECT)+"&code_verifier="+Pkce.enc(v),"application/x-www-form-urlencoded"));}
 private void acceptToken(JSONObject r)throws Exception{token=r.getString("access_token");refresh=r.optString("refresh_token",refresh);expires=System.currentTimeMillis()+r.optLong("expires_in",3600)*1000-30000;}
 private void renew()throws Exception{if(refresh.isEmpty())throw new IOException("Connect Spotify in Settings.");acceptToken(request("POST","https://accounts.spotify.com/api/token",null,"grant_type=refresh_token&refresh_token="+Pkce.enc(refresh)+"&client_id="+Pkce.enc(client()),"application/x-www-form-urlencoded"));}
 public synchronized JSONObject api(String method,String path,JSONObject body)throws Exception{if(!path.startsWith("/")||path.startsWith("//"))throw new IOException("Invalid API path");if(!connected())throw new IOException("Connect Spotify in Settings.");if(System.currentTimeMillis()<backoff)throw new IOException("Spotify rate limit. Try again shortly.");if(System.currentTimeMillis()>=expires)renew();try{return request(method,"https://api.spotify.com/v1"+path,token,body==null?null:body.toString(),"application/json");}catch(ApiError e){if(e.status==401&&!refresh.isEmpty()){renew();return request(method,"https://api.spotify.com/v1"+path,token,body==null?null:body.toString(),"application/json");}if(e.status==429)backoff=System.currentTimeMillis()+e.retry*1000L;throw e;}}
 public static final class ApiError extends IOException{final int status,retry;ApiError(int s,int r,String m){super(m);status=s;retry=r;}}
 private static JSONObject request(String method,String url,String bearer,String body,String type)throws Exception{
  HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(20000);c.setRequestMethod(method);c.setRequestProperty("Accept","application/json");if(bearer!=null)c.setRequestProperty("Authorization","Bearer "+bearer);
  try{if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type",type);try(OutputStream o=c.getOutputStream()){o.write(body.getBytes(StandardCharsets.UTF_8));}}int status=c.getResponseCode();if(status==204)return new JSONObject();if(status<200||status>=300){int retry=10;try{retry=Integer.parseInt(c.getHeaderField("Retry-After"));}catch(Exception ignored){}String msg=status==401?"Spotify authorization expired. Reconnect.":status==403?"Spotify denied this action. Check Premium, app access and scopes.":status==404?"No active Spotify device, or item unavailable. Open Spotify and try again.":status==429?"Spotify rate limit. Try again in "+retry+" seconds.":"Spotify request failed ("+status+").";throw new ApiError(status,Math.max(1,retry),msg);}try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){out.write(buf,0,n);if(out.size()>8*1024*1024)throw new IOException("Response too large");}String s=new String(out.toByteArray(),StandardCharsets.UTF_8);return s.isEmpty()?new JSONObject():new JSONObject(s);}}finally{c.disconnect();}
 }
 public static String image(JSONObject o){JSONArray a=o.optJSONArray("images");if(a==null||a.length()==0)return "";JSONObject first=a.optJSONObject(0);return first==null?"":first.optString("url");}
 public static String artist(JSONObject o){JSONArray a=o.optJSONArray("artists");StringBuilder s=new StringBuilder();if(a!=null)for(int i=0;i<a.length();i++){JSONObject x=a.optJSONObject(i);if(x!=null){if(s.length()>0)s.append(", ");s.append(x.optString("name"));}}return s.toString();}
 public static boolean safeImage(String value){try{URI u=URI.create(value);String h=u.getHost();return "https".equals(u.getScheme())&&u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443)&&h!=null&&(h.equals("i.scdn.co")||h.endsWith(".scdn.co")||h.equals("mosaic.scdn.co")||h.equals("image-cdn-ak.spotifycdn.com")||h.endsWith(".spotifycdn.com"));}catch(Exception e){return false;}}
}
