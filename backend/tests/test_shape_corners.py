import unittest

from app.main import (
    ShapeWatermarkConfig,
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


if __name__ == "__main__":
    unittest.main()
