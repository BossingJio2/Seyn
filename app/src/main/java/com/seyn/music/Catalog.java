package com.seyn.music;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import okhttp3.*;
import org.schabi.newpipe.extractor.*;
import org.schabi.newpipe.extractor.downloader.Downloader;
import org.schabi.newpipe.extractor.downloader.Request;
import org.schabi.newpipe.extractor.downloader.Response;
import org.schabi.newpipe.extractor.exceptions.ReCaptchaException;
import org.schabi.newpipe.extractor.services.youtube.linkHandler.YoutubeSearchQueryHandlerFactory;
import org.schabi.newpipe.extractor.search.SearchExtractor;
import org.schabi.newpipe.extractor.stream.*;
public final class Catalog {
 public static final AtomicInteger denied=new AtomicInteger();
 public static final OkHttpClient HTTP=new OkHttpClient.Builder().connectTimeout(20,TimeUnit.SECONDS).readTimeout(30,TimeUnit.SECONDS)
 .cookieJar(CookieJar.NO_COOKIES).followSslRedirects(false).addInterceptor(chain->{if(!NetworkPolicy.allowed(chain.request().url().toString())){denied.incrementAndGet();throw new IOException("Network destination blocked");}return chain.proceed(chain.request());})
 .addNetworkInterceptor(chain->{if(!NetworkPolicy.allowed(chain.request().url().toString())){denied.incrementAndGet();throw new IOException("Redirect blocked");}return chain.proceed(chain.request());}).build();
 private static boolean ready;
 public static synchronized void init(){if(ready)return;NewPipe.init(new Downloader(){
 @Override public Response execute(Request req)throws IOException,ReCaptchaException{
  okhttp3.Request.Builder b=new okhttp3.Request.Builder().url(req.url());
  for(Map.Entry<String,List<String>> e:req.headers().entrySet())for(String v:e.getValue())if(!e.getKey().equalsIgnoreCase("Cookie")&&!e.getKey().equalsIgnoreCase("Authorization")&&!e.getKey().equalsIgnoreCase("Content-Length"))b.addHeader(e.getKey(),v);
  byte[] data=req.dataToSend();String method=req.httpMethod();RequestBody body=data!=null?RequestBody.create(data,null):("POST".equals(method)||"PUT".equals(method)?RequestBody.create(new byte[0],null):null);
  b.method(method,body);
  try(okhttp3.Response r=HTTP.newCall(b.build()).execute()){if(r.code()==429)throw new ReCaptchaException("Source rate limit",req.url());String text=r.body()==null?"":r.body().string();return new Response(r.code(),r.message(),r.headers().toMultimap(),text,r.request().url().toString());}
 }
 });ready=true;}
 public static List<Track> search(String query)throws Exception{init();SearchExtractor s=ServiceList.YouTube.getSearchExtractor(query,Collections.singletonList(YoutubeSearchQueryHandlerFactory.MUSIC_SONGS),"");s.fetchPage();return tracks(s.getInitialPage().getItems());}
 private static List<Track> tracks(List<? extends InfoItem> items){List<Track> out=new ArrayList<>();Set<String> ids=new HashSet<>();for(InfoItem item:items){if(!(item instanceof StreamInfoItem))continue;StreamInfoItem s=(StreamInfoItem)item;String id=videoId(s.getUrl());if(!NetworkPolicy.id(id)||!ids.add(id))continue;String image="";if(!s.getThumbnails().isEmpty())image=s.getThumbnails().get(0).getUrl();out.add(new Track(id,s.getName(),s.getUploaderName(),image,s.getDuration()));if(out.size()>=40)break;}return out;}
 private static String videoId(String url){try{java.net.URI u=java.net.URI.create(url);String q=u.getRawQuery();if(q!=null)for(String p:q.split("&"))if(p.startsWith("v="))return p.substring(2);return "";}catch(Exception e){return "";}}
 public static List<Track> related(String id)throws Exception{if(!NetworkPolicy.id(id))throw new IOException("Invalid track");init();return tracks(StreamInfo.getInfo(ServiceList.YouTube,"https://www.youtube.com/watch?v="+id).getRelatedItems());}
 private static final Map<String,Entry> CACHE=new LinkedHashMap<>();
 private static class Entry{String url;long time;Entry(String u){url=u;time=System.currentTimeMillis();}}
 public static String stream(String id)throws IOException{
  if(!NetworkPolicy.id(id))throw new IOException("Invalid track ID");init();
  synchronized(CACHE){Entry e=CACHE.get(id);if(e!=null&&System.currentTimeMillis()-e.time<180000)return e.url;}
  try{StreamInfo info=StreamInfo.getInfo(ServiceList.YouTube,"https://www.youtube.com/watch?v="+id);
   AudioStream best=null;for(AudioStream a:info.getAudioStreams())if(a.isUrl()&&a.getDeliveryMethod()==DeliveryMethod.PROGRESSIVE_HTTP&&NetworkPolicy.allowed(a.getContent())&&(best==null||a.getAverageBitrate()>best.getAverageBitrate()))best=a;
   if(best==null)throw new IOException("No compatible public audio stream");
   String url=best.getContent();synchronized(CACHE){if(CACHE.size()>=30)CACHE.remove(CACHE.keySet().iterator().next());CACHE.put(id,new Entry(url));}return url;
  }catch(Exception e){throw new IOException("Track unavailable from source. Try another song.",e);}
 }
 public static void clear(){synchronized(CACHE){CACHE.clear();}}
}
