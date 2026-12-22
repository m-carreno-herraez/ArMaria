import unittest

from PIL import Image

from imaging import BACKGROUND, MAX_SIDE, fit_size, prepare_input


class FitSizeTest(unittest.TestCase):
    def test_reduce_por_lado_largo(self):
        self.assertEqual(fit_size(4000, 3000), (1024, 768))
        self.assertEqual(fit_size(3000, 4000), (768, 1024))

    def test_no_amplia_y_redondea_a_multiplos_de_16(self):
        self.assertEqual(fit_size(800, 600), (800, 608))  # 600 -> 608
        w, h = fit_size(1001, 333)
        self.assertEqual((w % 16, h % 16), (0, 0))

    def test_nunca_supera_el_maximo(self):
        for w, h in [(1023, 1023), (1030, 20), (5000, 4999), (1024, 1024), (1, 5000)]:
            nw, nh = fit_size(w, h)
            self.assertLessEqual(max(nw, nh), MAX_SIDE)
            self.assertGreaterEqual(min(nw, nh), 16)

    def test_dimensiones_invalidas(self):
        with self.assertRaises(ValueError):
            fit_size(0, 10)


class PrepareInputTest(unittest.TestCase):
    def test_limita_a_1024(self):
        out = prepare_input(Image.new("RGB", (3000, 2000), "red"))
        self.assertEqual(out.size, (1024, 688))
        self.assertEqual(out.mode, "RGB")

    def test_aplana_transparencia_sobre_gris_claro(self):
        rgba = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        out = prepare_input(rgba)
        self.assertEqual(out.mode, "RGB")
        self.assertEqual(out.getpixel((10, 10)), BACKGROUND)

    def test_convierte_escala_de_grises_y_paleta(self):
        self.assertEqual(prepare_input(Image.new("L", (64, 64), 128)).mode, "RGB")
        self.assertEqual(prepare_input(Image.new("P", (64, 64))).mode, "RGB")

    def test_respeta_orientacion_exif(self):
        img = Image.new("RGB", (200, 100), "blue")
        exif = Image.Exif()
        exif[0x0112] = 6  # rotar 90° en sentido horario al mostrar
        rotated = Image.open(__import__("io").BytesIO(self._save(img, exif)))
        out = prepare_input(rotated)
        self.assertEqual(out.size, (96, 192))

    @staticmethod
    def _save(img, exif):
        import io

        buf = io.BytesIO()
        img.save(buf, format="JPEG", exif=exif)
        return buf.getvalue()


if __name__ == "__main__":
    unittest.main()
