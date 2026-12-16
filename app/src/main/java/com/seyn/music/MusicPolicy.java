package com.seyn.music;
import java.net.URI;
import java.net.URLEncoder;
import java.io.UnsupportedEncodingException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Collections;
import java.util.Locale;
import java.util.Set;

public final class MusicPolicy {
    public static final String HOME="https://music.youtube.com/";
    private static final Set<String> FILTERS=Collections.unmodifiableSet(new HashSet<>(Arrays.asList("doubleclick.net","googlesyndication.com","googleadservices.com","adservice.google.com","google-analytics.com","analytics.google.com","googletagmanager.com","scorecardresearch.com","hotjar.com","clarity.ms","segment.io","amplitude.com","mixpanel.com","quantserve.com","adsrvr.org","adnxs.com","criteo.com","criteo.net","demdex.net","rubiconproject.com","taboola.com","outbrain.com","moatads.com","openx.net","pubmatic.com")));
    private MusicPolicy(){}
    private static String host(String value) {
        try { URI u=URI.create(value); if(!"https".equalsIgnoreCase(u.getScheme())||u.getRawUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443)||u.getHost()==null)return "";return u.getHost().toLowerCase(Locale.ROOT); } catch(Exception e){return "";}
    }
    public static boolean music(String value){return host(value).equals("music.youtube.com");}
    public static boolean allowed(String value){return music(value)||host(value).equals("accounts.google.com")||host(value).equals("consent.youtube.com")||host(value).equals("consent.google.com");}
    public static boolean blocked(String value){
        String h=host(value);for(String d:FILTERS)if(h.equals(d)||h.endsWith("."+d))return true;return false;
    }
    public static int ruleCount(){return FILTERS.size();}
    public static String destination(String raw){
        String q=raw==null?"":raw.trim();if(q.isEmpty())return null;
        if(q.matches("(?is)^[a-z][a-z0-9+.-]*:.*"))return music(q)?q:null;
        if(q.matches("(?is)^[^\\s/]+\\.[a-z]{2,}(?:[/?#].*)?$")){String u="https://"+q;return music(u)?u:null;}
        try{return HOME+"search?q="+URLEncoder.encode(q,"UTF-8");}catch(UnsupportedEncodingException e){throw new AssertionError(e);}
    }
}
