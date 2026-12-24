<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Site;

use Elementor\Modules\CompositeWidgets\Site\Site_Widget_Instances;
use Elementor\Testing\Modules\CompositeWidgets\Fixtures\Composite_Widget_Id;
use PHPUnit\Framework\TestCase;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

require_once __DIR__ . '/../fixtures/composite-widget-id.php';

class Test_Site_Widget_Instances extends TestCase {
	/**
	 * @dataProvider roots_provider
	 */
	public function test_is_site_widget_root__matches_only_the_site_group( array $element_data, bool $expected ) {
		// Act.
		$result = Site_Widget_Instances::is_site_widget_root( $element_data );

		// Assert.
		$this->assertSame( $expected, $result );
	}

	public function roots_provider(): array {
		return [
			'a site widget root' => [ $this->widget_root( Composite_Widget_Id::build( 'promo-card', 'site' ) ), true ],
			'a code widget root' => [ $this->widget_root( Composite_Widget_Id::build( 'icon-button' ) ), false ],
			'a group that only starts with site' => [ $this->widget_root( 'elementor/sitebuilder/card' ), false ],
			'an element without a marker' => [ [ 'elType' => 'e-flexbox' ], false ],
		];
	}

	/**
	 * @dataProvider unavailable_provider
	 */
	public function test_is_unavailable__only_for_a_site_widget_no_provider_registered( array $element_data, array $definitions_by_id, bool $expected ) {
		// Act.
		$result = Site_Widget_Instances::is_unavailable( $element_data, $definitions_by_id );

		// Assert.
		$this->assertSame( $expected, $result );
	}

	public function unavailable_provider(): array {
		$registered = [ Composite_Widget_Id::build( 'promo-card', 'site' ) => [ 'id' => Composite_Widget_Id::build( 'promo-card', 'site' ) ] ];

		return [
			'a registered site widget' => [ $this->widget_root( Composite_Widget_Id::build( 'promo-card', 'site' ) ), $registered, false ],
			'a site widget without a provider' => [ $this->widget_root( Composite_Widget_Id::build( 'promo-card', 'site' ) ), [], true ],
			'an unregistered code widget' => [ $this->widget_root( Composite_Widget_Id::build( 'removed', 'widgets', 'acme' ) ), [], false ],
			'an element without a marker' => [ [ 'elType' => 'e-flexbox' ], [], false ],
		];
	}

	private function widget_root( string $widget_id ): array {
		return [
			'elType' => 'e-flexbox',
			'part' => 'root',
			'widget' => [
				'id' => $widget_id,
				'version' => 1,
			],
		];
	}
}
