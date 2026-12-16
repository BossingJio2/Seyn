package com.seyn.music;
import org.junit.Test;
import static org.junit.Assert.*;
public class PkceTest {
 @Test public void rfc7636(){assertEquals("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",Pkce.challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"));}
 @Test public void verifier(){String a=Pkce.random();assertEquals(43,a.length());assertTrue(a.matches("[A-Za-z0-9_-]+"));assertNotEquals(a,Pkce.random());}
 @Test public void idValidation(){assertTrue(Pkce.clientId("0123456789abcdef0123456789abcdef"));assertFalse(Pkce.clientId("client-secret"));assertFalse(Pkce.clientId(null));}
 @Test public void encode(){assertEquals("hello+world%26x",Pkce.enc("hello world&x"));}
}
