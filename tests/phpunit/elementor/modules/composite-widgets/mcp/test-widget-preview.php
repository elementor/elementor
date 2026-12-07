<?php

namespace Elementor\Testing\Modules\CompositeWidgets\Mcp;

use Elementor\Modules\AtomicWidgets\PropTypeMigrations\Migrations_Orchestrator;
use Elementor\Modules\CompositeWidgets\Definitions\Definition_Migrator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Widgets_Definitions_Registry;
use Elementor\Modules\CompositeWidgets\Instance\Widget_Instance_Factory;
use Elementor\Modules\CompositeWidgets\Mcp\Preview\Preview_Widget_Ability;
use Elementor\Modules\CompositeWidgets\Mcp\Preview\Render_Widget_Preview_Ability;
use Elementor\Modules\CompositeWidgets\Mcp\Preview\Widget_Preview_App_Resource_Ability;
use Elementor\Modules\CompositeWidgets\Semantics\Json_Ld_Printer;
use Elementor\Modules\CompositeWidgets\Semantics\Semantics;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Test_Widget_Preview extends Elementor_Test_Base {
	const PRICING_CARD_ID = 'elementor/pricing-card';
	const PRICING_CARD_FILE = __DIR__ . '/../../../../../../modules/composite-widgets/schema/examples/pricing-card.json';

	private Widgets_Definitions_Registry $registry;

	public function setUp(): void {
		parent::setUp();

		$this->registry = new Widgets_Definitions_Registry(
			Widget_Definition_Validator::make(),
			new Definition_Migrator( Migrations_Orchestrator::make() )
		);

		$this->assertTrue( $this->registry->register_from_json( self::PRICING_CARD_FILE ) );
	}

	public function test_preview__returns_the_semantic_record_presets_and_render_call() {
		// Arrange.
		$this->act_as_admin();
		$input = [
			'widget_id' => self::PRICING_CARD_ID,
			'presets' => [ 'card_style' => 'card' ],
		];

		// Act.
		$result = ( new Preview_Widget_Ability( $this->registry ) )->execute( $input );

		// Assert.
		$this->assertSame( 'Pricing card', $result['widget']['title'] );
		$this->assertSame( [
			'@type' => 'Offer',
			'name' => 'Pro',
			'price' => '29',
			'priceCurrency' => 'USD',
			'description' => [ 'Unlimited sites', 'Priority support' ],
		], $result['semantics'] );
		$this->assertSame( 'card', $result['presets'][0]['active'] );
		$this->assertSame( [ 'plain', 'card' ], array_column( $result['presets'][0]['options'], 'id' ) );
		$this->assertSame( Render_Widget_Preview_Ability::WIRE_NAME, $result['render']['tool'] );
		$this->assertSame( $input, $result['render']['arguments'] );
		$this->assertArrayNotHasKey( 'html', $result, 'The markup stays out of the model-facing result.' );
	}

	public function test_preview__unknown_widget_is_an_error() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$result = ( new Preview_Widget_Ability( $this->registry ) )->execute( [ 'widget_id' => 'elementor/nope' ] );

		// Assert.
		$this->assertWPError( $result );
		$this->assertSame( 'widget_not_found', $result->get_error_code() );
	}

	public function test_render__returns_self_contained_html_and_css() {
		// Arrange.
		$this->act_as_admin();

		// Act.
		$result = ( new Render_Widget_Preview_Ability( $this->registry ) )->execute( [
			'widget_id' => self::PRICING_CARD_ID,
			'items' => [ 'features' => 3 ],
		] );

		// Assert.
		$this->assertStringContainsString( 'Pro', $result['html'] );
		$this->assertStringContainsString( '$29 / month', $result['html'] );
		$this->assertSame( 2, substr_count( $result['html'], 'Unlimited sites' ), 'The third item copies the prototype (the first item).' );
		$this->assertStringContainsString( 'flex-direction:column', str_replace( ' ', '', $result['css'] ), 'The widget style layer is included.' );
		$this->assertStringStartsWith( 'elementor elementor-kit-', $result['wrapper_classes'] );
		$this->assertCount( 3, $result['semantics']['description'] );
	}

	public function test_preview_tool_and_view_are_linked_for_mcp_apps() {
		// Arrange.
		$this->act_as_admin();
		$resource = new Widget_Preview_App_Resource_Ability();

		// Act.
		$contents = $resource->execute()[0];

		// Assert.
		$this->assertSame( Widget_Preview_App_Resource_Ability::URI, $contents['uri'] );
		$this->assertSame( 'text/html;profile=mcp-app', $contents['mimeType'] );
		$this->assertStringStartsWith( '<!DOCTYPE html>', $contents['text'] );
		$this->assertStringContainsString( 'ui/initialize', $contents['text'] );
		$this->assertContains( 'http://example.org', $contents['_meta']['ui']['csp']['resourceDomains'] );
	}

	public function test_json_ld__lists_every_semantic_widget_on_the_page() {
		// Arrange.
		$definition = $this->registry->get( self::PRICING_CARD_ID );
		$card = ( new Widget_Instance_Factory() )->create( $definition );
		$post_id = $this->factory()->post->create();

		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
		update_post_meta( $post_id, '_elementor_data', wp_slash( wp_json_encode( [
			[
				'id' => 'wrap1',
				'elType' => 'e-flexbox',
				'settings' => [],
				'elements' => [ $card, ( new Widget_Instance_Factory() )->create( $definition ) ],
			],
		] ) ) );

		$printer = new Json_Ld_Printer( fn () => [ self::PRICING_CARD_ID => Semantics::compile( $definition ) ] );

		// Act.
		$json_ld = $printer->build_for_post( $post_id );

		// Assert.
		$this->assertSame( 'https://schema.org', $json_ld['@context'] );
		$this->assertCount( 2, $json_ld['@graph'] );
		$this->assertSame( 'Offer', $json_ld['@graph'][1]['@type'] );
	}

	public function test_json_ld__nothing_for_pages_without_semantic_widgets() {
		// Arrange.
		$post_id = $this->factory()->post->create();
		update_post_meta( $post_id, '_elementor_edit_mode', 'builder' );
		update_post_meta( $post_id, '_elementor_data', '[]' );

		$printer = new Json_Ld_Printer( fn () => [ self::PRICING_CARD_ID => Semantics::compile( $this->registry->get( self::PRICING_CARD_ID ) ) ] );

		// Act & Assert.
		$this->assertNull( $printer->build_for_post( $post_id ) );
	}
}
