package com.seyn.music;
import org.junit.Test;
import static org.junit.Assert.*;
public class NetworkPolicyTest {
 @Test public void mediaHosts(){assertTrue(NetworkPolicy.allowed("https://music.youtube.com/youtubei/v1/search"));assertTrue(NetworkPolicy.allowed("https://rr1.googlevideo.com/videoplayback"));assertTrue(NetworkPolicy.allowed("https://i.ytimg.com/vi/a/hqdefault.jpg"));}
 @Test public void deny(){for(String s:new String[]{"https://doubleclick.net/ad","https://google-analytics.com/x","https://youtube.com.evil.com/","http://youtube.com/","https://evil@youtube.com/","https://youtube.com:123/","https://www.youtube.com/api/stats/watchtime","https://music.youtube.com/youtubei/v1/log_event"})assertFalse(s,NetworkPolicy.allowed(s));}
 @Test public void ids(){assertTrue(NetworkPolicy.id("abcdefghijk"));assertFalse(NetworkPolicy.id("https://example.org"));assertFalse(NetworkPolicy.id("abc"));}
}
