package com.seyn.music;
import java.net.URI;
import java.util.Locale;
public final class NetworkPolicy {
 private NetworkPolicy(){}
 private static final String[] HOSTS={"youtube.com","googlevideo.com","ytimg.com","ggpht.com","youtubei.googleapis.com","youtube.googleapis.com","googleusercontent.com"};
 public static boolean allowed(String value){
  try{URI u=URI.create(value);if(!"https".equalsIgnoreCase(u.getScheme())||u.getRawUserInfo()!=null||u.getHost()==null||(u.getPort()!=-1&&u.getPort()!=443))return false;String h=u.getHost().toLowerCase(Locale.ROOT),p=u.getPath()==null?"":u.getPath().toLowerCase(Locale.ROOT);
   if(p.startsWith("/api/stats/")||p.startsWith("/ptracking")||p.startsWith("/pagead/")||p.startsWith("/get_midroll_info")||p.startsWith("/youtubei/v1/log_event"))return false;
   for(String d:HOSTS)if(h.equals(d)||h.endsWith("."+d))return true;
   return false;
  }catch(Exception e){return false;}
 }
 public static boolean id(String s){return s!=null&&s.matches("[A-Za-z0-9_-]{11}");}
}
