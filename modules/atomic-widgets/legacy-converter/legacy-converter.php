<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Accordion_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Button_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Container_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Divider_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Dynamic_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Element_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Form_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Google_Maps_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Heading_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Icon_Box_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Icon_List_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Icon_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Social_Icons_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Image_Box_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Image_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Nav_Menu_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Posts_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Price_List_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Price_Table_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Video_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Image_Carousel_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Media_Carousel_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Slides_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Tabs_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Testimonial_Carousel_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Testimonial_Mapper;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers\Text_Editor_Mapper;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Converts a legacy element tree (as the template library returns it, after import) to atomic elements.
 *
 * Children are converted first, so a container's mapper gets them ready to nest. An element without a mapper, or
 * whose mapper declines it, stays as it is, with its converted children, and is listed in the report.
 */
class Legacy_Converter {
	/**
	 * @var array<string, Element_Mapper>
	 */
	private array $mappers = [];

	public function __construct( array $mappers ) {
		foreach ( $mappers as $mapper ) {
			if ( ! $mapper instanceof Element_Mapper ) {
				throw new \InvalidArgumentException( 'A legacy converter mapper must implement ' . Element_Mapper::class );
			}

			$this->mappers[ $mapper->get_legacy_type() ] = $mapper;
		}
	}

	public static function make(): self {
		return new self( apply_filters( 'elementor/atomic-widgets/legacy-converter/mappers', [
			new Container_Mapper(),
			new Heading_Mapper(),
			new Text_Editor_Mapper(),
			new Image_Mapper(),
			new Button_Mapper(),
			new Divider_Mapper(),
			new Google_Maps_Mapper(),
			new Icon_Box_Mapper(),
			new Image_Box_Mapper(),
			new Icon_Mapper(),
			new Icon_List_Mapper(),
			new Social_Icons_Mapper(),
			new Form_Mapper(),
			new Accordion_Mapper( 'accordion' ),
			new Accordion_Mapper( 'toggle' ),
			new Tabs_Mapper(),
			new Nav_Menu_Mapper(),
			new Posts_Mapper(),
			new Testimonial_Mapper(),
			new Price_List_Mapper(),
			new Price_Table_Mapper(),
			new Video_Mapper(),
			new Image_Carousel_Mapper(),
			new Media_Carousel_Mapper(),
			new Slides_Mapper(),
			new Testimonial_Carousel_Mapper(),
			Dynamic_Mapper::text( 'theme-post-title', 'post-title' ),
			Dynamic_Mapper::text( 'theme-page-title', 'page-title' ),
			Dynamic_Mapper::text( 'theme-site-title', 'site-title' ),
			Dynamic_Mapper::text( 'theme-archive-title', 'archive-title' ),
			Dynamic_Mapper::text( 'theme-post-excerpt', 'post-excerpt', [ 'header_size' => 'p' ] ),
			Dynamic_Mapper::image( 'theme-site-logo', 'site-logo' ),
			Dynamic_Mapper::image( 'theme-post-featured-image', 'post-featured-image' ),
		] ) );
	}

	/**
	 * @return string[] The legacy element types that have a mapper, so callers can tell up front what converts.
	 */
	public function get_legacy_types(): array {
		return array_keys( $this->mappers );
	}

	/**
	 * @param array[] $elements
	 *
	 * @return array{elements: array[], report: array}
	 */
	public function convert( array $elements ): array {
		$context = new Conversion_Context( new Conversion_Report() );

		return [
			'elements' => $this->convert_list( $elements, $context ),
			'report' => $context->get_report()->to_array(),
		];
	}

	private function convert_list( array $elements, Conversion_Context $context ): array {
		$converted = [];

		foreach ( $elements as $element ) {
			if ( ! is_array( $element ) ) {
				continue;
			}

			foreach ( $this->convert_element( $element, $context ) as $node ) {
				$converted[] = $node;
			}
		}

		return $converted;
	}

	private function convert_element( array $element, Conversion_Context $context ): array {
		$children = $this->convert_list( $element['elements'] ?? [], $context );
		$type = self::legacy_type( $element );
		$id = (string) ( $element['id'] ?? '' );
		$mapper = $this->mappers[ $type ] ?? null;

		if ( null === $mapper ) {
			$context->get_report()->add( $id, $type, Conversion_Report::KEPT_LEGACY, [ 'No atomic equivalent yet' ] );

			return [ array_merge( $element, [ 'elements' => $children ] ) ];
		}

		$context->set_in_widget( 'widget' === ( $element['elType'] ?? '' ) );

		try {
			$nodes = $mapper->map( $element, $children, $context );
		} catch ( \Throwable $e ) {
			$context->note( 'Conversion failed: ' . $e->getMessage() );
			$nodes = null;
		} finally {
			$context->set_in_widget( false );
		}

		$notes = $context->take_notes();

		if ( null === $nodes ) {
			$context->get_report()->add( $id, $type, Conversion_Report::KEPT_LEGACY, $notes );

			return [ array_merge( $element, [ 'elements' => $children ] ) ];
		}

		$status = empty( $notes ) ? Conversion_Report::CONVERTED : Conversion_Report::PARTIAL;
		$context->get_report()->add( $id, $type, $status, $notes );

		return $nodes;
	}

	private static function legacy_type( array $element ): string {
		if ( 'widget' === ( $element['elType'] ?? '' ) ) {
			return (string) ( $element['widgetType'] ?? '' );
		}

		return (string) ( $element['elType'] ?? '' );
	}
}
