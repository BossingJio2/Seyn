package com.seyn.music;
import org.junit.Test;
import static org.junit.Assert.*;
public class MusicPolicyTest {
 @Test public void onlyMusicAndAccount(){assertTrue(MusicPolicy.allowed("https://music.youtube.com/watch?v=abc"));assertTrue(MusicPolicy.allowed("https://accounts.google.com/"));assertFalse(MusicPolicy.allowed("https://www.youtube.com/"));assertFalse(MusicPolicy.allowed("https://open.spotify.com/"));assertFalse(MusicPolicy.allowed("https://music.youtube.com.evil.test/"));assertFalse(MusicPolicy.allowed("http://music.youtube.com/"));assertFalse(MusicPolicy.allowed("https://a@music.youtube.com/"));assertFalse(MusicPolicy.allowed("https://music.youtube.com:444/"));}
 @Test public void knownDomains(){assertTrue(MusicPolicy.blocked("https://a.doubleclick.net/a"));assertTrue(MusicPolicy.blocked("https://www.google-analytics.com/a"));assertFalse(MusicPolicy.blocked("https://doubleclick.net.example.org/"));assertFalse(MusicPolicy.blocked("https://music.youtube.com/"));assertFalse(MusicPolicy.blocked("https://rr1.googlevideo.com/videoplayback"));}
 @Test public void search(){assertEquals("https://music.youtube.com/search?q=hello+world",MusicPolicy.destination("hello world"));assertEquals("https://music.youtube.com/watch?v=x",MusicPolicy.destination("music.youtube.com/watch?v=x"));assertNull(MusicPolicy.destination("https://example.com"));assertNull(MusicPolicy.destination("javascript:alert(1)"));}
}
