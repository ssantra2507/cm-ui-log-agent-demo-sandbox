<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="2.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
	xmlns:msxsl="urn:schemas-microsoft-com:xslt">
    <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes" />
    <xsl:template match="/">
        <xsl:choose>
            <xsl:when test="rss">
              <div class="card-title fs-xl font-weight-bold">
                <xsl:value-of select="rss/channel/title"/>
              </div>
                <p style="color: White; background-color: #8b6691; font-size: 18px; font-weight: Bold; padding: 5px">
                    <xsl:if test="rss/channel/image/url!=''">
                        <xsl:element name="a">
                            <xsl:attribute name="href">
                                <xsl:value-of select="rss/channel/image/link"/>
                            </xsl:attribute>
                            <xsl:element name="img">
                                <xsl:attribute name="src">
                                    <xsl:value-of select="rss/channel/image/url"/>
                                </xsl:attribute>
                                <xsl:attribute name="style">
                                    border-width:0px; font-weight: 700;
                                </xsl:attribute>
                                <xsl:attribute name="alt">
                                    <xsl:value-of select="rss/channel/image/title"/>
                                </xsl:attribute>
                            </xsl:element>
                        </xsl:element>
                    </xsl:if>
                    <xsl:value-of select="rss/channel/title"/>
                </p>
                <!--p style="font-family: 'Microsoft Sans Serif'; font-size: 10pt"-->
                <xsl:choose>
                    <xsl:when test="starts-with(rss/channel/description,'&lt;div&gt;')">
                        <!--xsl:value-of select="rss/channel/description"/-->
                    </xsl:when>
                    <xsl:otherwise>
                        <div>
                        <xsl:value-of select="rss/channel/description"/>
                        </div>
                    </xsl:otherwise>
                </xsl:choose>
                <!--div style="font-size:10pt;font-family: 'Verdana'">
                    <xsl:value-of select="rss/channel/description"/>
                </div-->
                <!--/p-->
                <hr/>
                <xsl:if test="count(rss/channel/item)=0">No news items to display.</xsl:if>
                <xsl:apply-templates select="rss/channel/item">
                    <!-- <xsl:sort order="descending" select="pubDate" /> don't try to sort by pubDate -->
                </xsl:apply-templates>
                </xsl:when>
            <xsl:otherwise>
                <div class="rsswarning">
                    The news feed does not appear to be valid XML.
                </div>
            </xsl:otherwise>
        </xsl:choose>
    </xsl:template>

    <xsl:template match="item">
        <div>
            <xsl:element name="a">
                <xsl:attribute name="href">
                    <xsl:value-of select="link"/>
                </xsl:attribute>
                <xsl:attribute name="class">
                    <xsl:value-of select="'articletitle'"/>
                </xsl:attribute>
                <xsl:value-of select="title"/>
            </xsl:element>
            <xsl:element name="div">
                <xsl:attribute name="class">
                  <xsl:value-of select="'pubdate'"/>
                </xsl:attribute>
                <xsl:value-of select="pubDate"/>
            </xsl:element>
            <br/>
            <xsl:element name="div">
                <xsl:attribute name="class">
                  <xsl:value-of select="'feeddescription'"/>
                </xsl:attribute>
                <xsl:value-of disable-output-escaping='yes' select="description"/>
            </xsl:element>
        </div>
    </xsl:template>

</xsl:stylesheet>
