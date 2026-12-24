<?php
namespace Elementor\Testing\Includes\TemplateLibrary;

use Elementor\Core\Common\Modules\Connect\Module as ConnectModule;
use Elementor\TemplateLibrary\Classes\Remote_Templates_Rules;
use Elementor\TemplateLibrary\Source_Remote;
use ElementorEditorTesting\Elementor_Test_Base;

class Elementor_Test_Remote_Templates_Rules extends Elementor_Test_Base {

	public function tearDown(): void {
		remove_all_filters( 'elementor/template-library/remote/hidden_terms' );

		parent::tearDown();
	}

	public function test_is_hidden__matches_the_link_in_bio_subtype_regardless_of_case_and_separators() {
		$this->assertTrue( Remote_Templates_Rules::is_hidden( [ 'type' => 'block', 'subtype' => 'Link in Bio' ] ) );
		$this->assertTrue( Remote_Templates_Rules::is_hidden( [ 'type' => 'block', 'subtype' => 'link-in-bio' ] ) );
		$this->assertTrue( Remote_Templates_Rules::is_hidden( [ 'type' => 'block', 'subtype' => 'LINK_IN_BIO' ] ) );
		$this->assertTrue( Remote_Templates_Rules::is_hidden( [ 'type' => 'link_in_bio', 'subtype' => 'classic' ] ) );
	}

	public function test_is_hidden__keeps_other_templates() {
		$this->assertFalse( Remote_Templates_Rules::is_hidden( [ 'type' => 'block', 'subtype' => 'hero' ] ) );
		$this->assertFalse( Remote_Templates_Rules::is_hidden( [ 'type' => 'lb', 'subtype' => 'post' ] ) );
		$this->assertFalse( Remote_Templates_Rules::is_hidden( [ 'type' => 'page' ] ) );
		$this->assertFalse( Remote_Templates_Rules::is_hidden( [] ) );
	}

	public function test_hidden_terms__can_be_extended_with_a_filter() {
		add_filter( 'elementor/template-library/remote/hidden_terms', function ( $terms ) {
			$terms[] = 'Floating Bar';

			return $terms;
		} );

		$this->assertTrue( Remote_Templates_Rules::is_hidden( [ 'type' => 'floating_button', 'subtype' => 'floating bar' ] ) );
		$this->assertTrue( Remote_Templates_Rules::is_hidden( [ 'type' => 'block', 'subtype' => 'Link in Bio' ] ) );
	}

	public function test_filter_hidden__resolves_the_hidden_terms_filter_once() {
		$calls = 0;

		add_filter( 'elementor/template-library/remote/hidden_terms', function ( $terms ) use ( &$calls ) {
			$calls++;

			return $terms;
		} );

		$templates = [
			$this->template( 1, ConnectModule::ACCESS_TIER_FREE, 'hero' ),
			$this->template( 2, ConnectModule::ACCESS_TIER_FREE, 'Link in Bio' ),
			$this->template( 3, ConnectModule::ACCESS_TIER_FREE, 'about' ),
		];

		$this->assertSame( [ 1, 3 ], array_column( Remote_Templates_Rules::filter_hidden( $templates ), 'template_id' ) );
		$this->assertSame( 1, $calls );

		$calls = 0;

		Remote_Templates_Rules::filter_types_data( [
			'block' => [ 'categories' => [ 'about', 'Link in Bio', 'hero' ] ],
			'popup' => [ 'categories' => [ 'classic', 'fly-in' ] ],
		] );

		$this->assertSame( 1, $calls );
	}

	public function test_hidden_terms__can_be_cleared_with_a_filter() {
		add_filter( 'elementor/template-library/remote/hidden_terms', '__return_empty_array' );

		$this->assertFalse( Remote_Templates_Rules::is_hidden( [ 'type' => 'block', 'subtype' => 'Link in Bio' ] ) );
	}

	public function test_sort_free_first__keeps_the_order_within_each_group() {
		$templates = [
			$this->template( 1, ConnectModule::ACCESS_TIER_ESSENTIAL ),
			$this->template( 2, ConnectModule::ACCESS_TIER_FREE ),
			$this->template( 3, ConnectModule::ACCESS_TIER_ESSENTIAL_OCT_2023 ),
			$this->template( 4, ConnectModule::ACCESS_TIER_FREE ),
			$this->template( 5, ConnectModule::ACCESS_TIER_ESSENTIAL ),
		];

		$sorted = Remote_Templates_Rules::sort_free_first( $templates );

		$this->assertSame( [ 2, 4, 1, 3, 5 ], array_column( $sorted, 'template_id' ) );
	}

	public function test_is_free__falls_back_to_is_pro_when_there_is_no_access_tier() {
		$this->assertTrue( Remote_Templates_Rules::is_free( [ 'isPro' => false ] ) );
		$this->assertFalse( Remote_Templates_Rules::is_free( [ 'isPro' => true ] ) );
		$this->assertFalse( Remote_Templates_Rules::is_free( [ 'isPro' => false, 'accessTier' => ConnectModule::ACCESS_TIER_ESSENTIAL ] ) );
	}

	public function test_apply__hides_link_in_bio_and_lists_free_templates_first() {
		$templates = [
			$this->template( 1, ConnectModule::ACCESS_TIER_ESSENTIAL, 'hero' ),
			$this->template( 2, ConnectModule::ACCESS_TIER_FREE, 'Link in Bio' ),
			$this->template( 3, ConnectModule::ACCESS_TIER_FREE, 'about' ),
			$this->template( 4, ConnectModule::ACCESS_TIER_ESSENTIAL, 'Link in Bio' ),
			$this->template( 5, ConnectModule::ACCESS_TIER_ESSENTIAL, 'faq' ),
		];

		$this->assertSame( [ 3, 1, 5 ], array_column( Remote_Templates_Rules::apply( $templates ), 'template_id' ) );
	}

	public function test_filter_types_data__removes_hidden_categories_and_types() {
		add_filter( 'elementor/template-library/remote/hidden_terms', function ( $terms ) {
			$terms[] = 'floating_button';

			return $terms;
		} );

		$types_data = [
			'block' => [
				'categories' => [ 'about', 'Link in Bio', 'hero' ],
				'sets' => [ 'Wireframe' ],
			],
			'popup' => [ 'categories' => [ 'classic' ] ],
			'floating_button' => [ 'categories' => [ 'Floating Bar' ] ],
			'lb' => [ 'categories' => [ 'post', 'product' ] ],
		];

		$filtered = Remote_Templates_Rules::filter_types_data( $types_data );

		$this->assertSame( [ 'about', 'hero' ], $filtered['block']['categories'] );
		$this->assertSame( [ 'Wireframe' ], $filtered['block']['sets'] );
		$this->assertSame( [ 'classic' ], $filtered['popup']['categories'] );
		$this->assertSame( [ 'post', 'product' ], $filtered['lb']['categories'] );
		$this->assertArrayNotHasKey( 'floating_button', $filtered );
	}

	public function test_source_remote_get_items__applies_the_rules_to_the_fetched_templates() {
		$this->act_as_admin();

		$source = new class() extends Source_Remote {
			protected function get_templates_remotely( string $editor_layout_type ) {
				return [
					self::raw( 1, '1', 'essential', 'hero' ),
					self::raw( 2, '0', 'free', 'Link in Bio' ),
					self::raw( 3, '0', 'free', 'about' ),
					self::raw( 4, '1', 'essential', 'Link in Bio' ),
					self::raw( 5, '1', 'essential', 'faq' ),
				];
			}

			public static function raw( $id, $is_pro, $access_tier, $subtype ) {
				return [
					'id' => $id,
					'type' => 'block',
					'subtype' => $subtype,
					'title' => 'Template ' . $id,
					'thumbnail' => '',
					'tmpl_created' => 1670335603,
					'author' => 'Elementor',
					'url' => '',
					'tags' => '["Business"]',
					'is_pro' => $is_pro,
					'access_level' => '1' === $is_pro ? 1 : 0,
					'access_tier' => $access_tier,
					'popularity_index' => -1,
					'trend_index' => -1,
					'has_page_settings' => '0',
				];
			}
		};

		$items = $source->get_items();

		$this->assertSame( [ 3, 1, 5 ], array_column( $items, 'template_id' ) );
		$this->assertSame( [ 'free', 'essential', 'essential' ], array_column( $items, 'accessTier' ) );
	}

	private function template( $id, $access_tier, $subtype = 'hero' ) {
		return [
			'template_id' => $id,
			'type' => 'block',
			'subtype' => $subtype,
			'accessTier' => $access_tier,
			'isPro' => ConnectModule::ACCESS_TIER_FREE !== $access_tier,
		];
	}
}
