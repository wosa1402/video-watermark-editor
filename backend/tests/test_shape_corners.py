import unittest

from app.main import (
    ShapeWatermarkConfig,
    clamp_preview_time,
    parse_frame_count,
    parse_frame_rate,
    rounded_rectangle_corner_radii,
    shape_contains_pixel,
)


class ShapeCornerTests(unittest.TestCase):
    def test_legacy_corner_radius_sets_all_corners(self) -> None:
        watermark = ShapeWatermarkConfig.model_validate(
            {
                "x": 0,
                "y": 0,
                "width": 40,
                "height": 20,
                "corner_radius": 8,
            }
        )

        self.assertEqual(watermark.corner_radius_top_left, 8)
        self.assertEqual(watermark.corner_radius_top_right, 8)
        self.assertEqual(watermark.corner_radius_bottom_right, 8)
        self.assertEqual(watermark.corner_radius_bottom_left, 8)

    def test_explicit_corner_radius_overrides_legacy_value(self) -> None:
        watermark = ShapeWatermarkConfig.model_validate(
            {
                "x": 0,
                "y": 0,
                "width": 40,
                "height": 20,
                "corner_radius": 8,
                "corner_radius_top_right": 2,
            }
        )

        self.assertEqual(watermark.corner_radius_top_left, 8)
        self.assertEqual(watermark.corner_radius_top_right, 2)
        self.assertEqual(watermark.corner_radius_bottom_right, 8)
        self.assertEqual(watermark.corner_radius_bottom_left, 8)

    def test_null_legacy_corner_radius_uses_default_square_corners(self) -> None:
        watermark = ShapeWatermarkConfig.model_validate(
            {
                "x": 0,
                "y": 0,
                "width": 40,
                "height": 20,
                "corner_radius": None,
            }
        )

        self.assertEqual(watermark.corner_radius_top_left, 0)
        self.assertEqual(watermark.corner_radius_top_right, 0)
        self.assertEqual(watermark.corner_radius_bottom_right, 0)
        self.assertEqual(watermark.corner_radius_bottom_left, 0)

    def test_corner_radii_are_clamped_to_half_of_shortest_side(self) -> None:
        watermark = ShapeWatermarkConfig(
            x=0,
            y=0,
            width=40,
            height=20,
            corner_radius_top_left=99,
            corner_radius_top_right=6,
            corner_radius_bottom_right=12,
            corner_radius_bottom_left=0,
        )

        self.assertEqual(rounded_rectangle_corner_radii(watermark, 40, 20), (10, 6, 10, 0))

    def test_single_rounded_corner_only_cuts_that_corner(self) -> None:
        watermark = ShapeWatermarkConfig(
            x=0,
            y=0,
            width=20,
            height=20,
            corner_radius_top_left=8,
        )

        self.assertFalse(shape_contains_pixel(watermark, 0, 0, 20, 20))
        self.assertTrue(shape_contains_pixel(watermark, 19, 0, 20, 20))
        self.assertTrue(shape_contains_pixel(watermark, 19, 19, 20, 20))
        self.assertTrue(shape_contains_pixel(watermark, 0, 19, 20, 20))


class PreviewMetadataTests(unittest.TestCase):
    def test_parse_fractional_frame_rate(self) -> None:
        self.assertAlmostEqual(parse_frame_rate("30000/1001") or 0, 29.97003, places=5)

    def test_parse_frame_count_falls_back_to_duration_and_rate(self) -> None:
        self.assertEqual(parse_frame_count("N/A", 2.5, 24), 60)

    def test_clamp_preview_time_avoids_exact_video_end(self) -> None:
        self.assertEqual(clamp_preview_time(12, 10), 9.999)
        self.assertEqual(clamp_preview_time(-2, 10), 0)


if __name__ == "__main__":
    unittest.main()
