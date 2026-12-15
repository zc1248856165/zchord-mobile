import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.Image;
import java.awt.RenderingHints;
import java.awt.geom.Ellipse2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import javax.imageio.ImageIO;

// From zchord-mobile, run: java scripts/GenerateAppIcons.java
class GenerateAppIcons {
  static final String RES = "android/app/src/main/res/";
  static final String IOS = "ios/ZChordMobile/Images.xcassets/AppIcon.appiconset/";
  static final String IMAGES = "src/resources/images/";

  public static void main(String[] args) throws IOException {
    BufferedImage icon = ImageIO.read(Path.of("doc/images/icon.png").toFile());
    int side = icon.getWidth();
    if (side != icon.getHeight() || side < 1024 || icon.getColorModel().hasAlpha()) {
      throw new IllegalArgumentException("Expected an opaque RGB square of at least 1024 px");
    }

    // The iOS catalog supplies its own corner masks.
    for (int size : new int[]{20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024}) {
      export(icon, size, IOS + "AppIcon-" + size + ".png");
    }

    BufferedImage mark = new BufferedImage(side, side, BufferedImage.TYPE_INT_ARGB);
    BufferedImage mono = new BufferedImage(side, side, BufferedImage.TYPE_INT_ARGB);
    // The approved artwork has a pale, nearly neutral matte. Mask it before
    // downsampling so Android can tint the silhouette rather than the square.
    for (int y = 0; y < side; y++) {
      for (int x = 0; x < side; x++) {
        int pixel = icon.getRGB(x, y);
        int r = pixel >> 16 & 255, g = pixel >> 8 & 255, b = pixel & 255;
        int chroma = Math.max(r, Math.max(g, b)) - Math.min(r, Math.min(g, b));
        if (chroma > 32) {
          mark.setRGB(x, y, pixel);
          mono.setRGB(x, y, Color.WHITE.getRGB());
        }
      }
    }
    export(mark, 112, IMAGES + "zchord.png");

    // Center the complete mark in the 66 dp safe area of a 108 dp adaptive layer.
    int canvas = Math.round(side * 108f / 66);
    int inset = (canvas - side) / 2;
    BufferedImage adaptive = new BufferedImage(canvas, canvas, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = adaptive.createGraphics();
    g.drawImage(mark, inset, inset, null);
    g.dispose();
    export(adaptive, 432, RES + "drawable-xxxhdpi/ic_launcher_foreground.png");

    BufferedImage regular = legacy(icon, false);
    BufferedImage round = legacy(icon, true);
    String[] densities = {"mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"};
    String[] scales = {"", "@1.5x", "@2x", "@3x", "@4x"};
    int[] sizes = {48, 72, 96, 144, 192};
    for (int i = 0; i < densities.length; i++) {
      String dir = RES + "mipmap-" + densities[i] + "/";
      export(regular, sizes[i], dir + "ic_launcher.png");
      export(round, sizes[i], dir + "ic_launcher_round.png");
      export(mono, sizes[i] / 2, IMAGES + "notification" + scales[i] + ".png");
    }
  }

  static BufferedImage legacy(BufferedImage icon, boolean round) {
    int size = icon.getWidth();
    BufferedImage result = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
    Graphics2D g = result.createGraphics();
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
    g.setColor(new Color(icon.getRGB(0, 0)));
    g.fill(round ? new Ellipse2D.Float(0, 0, size, size)
                 : new RoundRectangle2D.Float(0, 0, size, size, size * .46f, size * .46f));
    g.setComposite(java.awt.AlphaComposite.SrcIn);
    g.drawImage(icon, 0, 0, null);
    g.dispose();
    return result;
  }

  static void export(BufferedImage image, int size, String file) throws IOException {
    Path output = Path.of(file);
    Files.createDirectories(output.getParent());
    int type = image.getColorModel().hasAlpha() ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB;
    BufferedImage scaled = new BufferedImage(size, size, type);
    Graphics2D g = scaled.createGraphics();
    g.drawImage(image.getScaledInstance(size, size, Image.SCALE_AREA_AVERAGING), 0, 0, null);
    g.dispose();
    ImageIO.write(scaled, "png", output.toFile());
  }
}
