<?php

use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Modules\AtomicWidgets\Utils\Custom_Attributes_Trust;
use Elementor\Modules\Interactions\Cache\Interactions_Postmeta;
use Elementor\Modules\Interactions\Interactions_Collector;
use Elementor\Modules\Interactions\Interactions_Frontend_Handler;
use Elementor\Modules\Interactions\Module;
use Elementor\Modules\Interactions\Untrusted_Code_Effects;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

/**
 * @group Elementor\Modules
 * @group Elementor\Modules\Interactions
 */
class Test_Untrusted_Code_Effects extends Elementor_Test_Base {

	private $original_experiment_state;

	public function setUp(): void {
		parent::setUp();

		$this->original_experiment_state = Plugin::$instance->experiments->get_feature_option(
			Module::CODE_INTERACTIONS_EXPERIMENT_NAME
		);
	}

	public function tearDown(): void {
		Interactions_Collector::instance()->reset();

		if ( null !== $this->original_experiment_state ) {
			Plugin::$instance->experiments->set_feature_default_state(
				Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
				$this->original_experiment_state
			);
		}

		parent::tearDown();
	}

	private function item( string $effect, string $trigger = 'load', array $extra_animation = [] ): array {
		$animation = array_merge(
			[ 'effect' => [ '$$type' => 'string', 'value' => $effect ] ],
			$extra_animation
		);

		return [
			'$$type' => 'interaction-item',
			'value' => [
				'trigger' => [ '$$type' => 'string', 'value' => $trigger ],
				'animation' => [
					'$$type' => 'animation-preset-props',
					'value' => $animation,
				],
			],
		];
	}

	private function post_last_edited_by( string $role ): int {
		$post_id = self::factory()->post->create();
		$editor_id = self::factory()->user->create( [ 'role' => $role ] );

		if ( 'administrator' === $role && is_multisite() ) {
			grant_super_admin( $editor_id );
		}

		update_post_meta( $post_id, Custom_Attributes_Trust::LAST_EDITOR_META_KEY, $editor_id );

		return $post_id;
	}

	private function set_code_interactions_experiment( bool $active ): void {
		Plugin::$instance->experiments->set_feature_default_state(
			Module::CODE_INTERACTIONS_EXPERIMENT_NAME,
			$active ? Experiments_Manager::STATE_ACTIVE : Experiments_Manager::STATE_INACTIVE
		);
	}

	private function elements_with_interactions( string $element_id, array $items ): array {
		return [
			[
				'id' => $element_id,
				'elType' => 'e-heading',
				'interactions' => [
					'items' => $items,
					'version' => 1,
				],
				'elements' => [],
			],
		];
	}

	public function test_remove__keeps_code_effects_on_a_post_last_edited_by_a_trusted_user() {
		// Arrange.
		$post_id = $this->post_last_edited_by( 'administrator' );
		$items = [
			$this->item( 'code' ),
			$this->item( 'code', 'load', [ 'fires_event' => [ '$$type' => 'string', 'value' => 'hero-ready' ] ] ),
			$this->item( 'fade', 'event', [ 'event' => [ '$$type' => 'string', 'value' => 'hero-ready' ] ] ),
			$this->item( 'fade' ),
		];

		// Act.
		$result = Untrusted_Code_Effects::remove( $items, $post_id );

		// Assert.
		$this->assertSame( $items, $result );
	}

	public function test_remove__drops_code_fires_event_and_event_on_untrusted_post_and_keeps_presets() {
		// Arrange.
		$post_id = $this->post_last_edited_by( 'author' );
		$preset_item = $this->item( 'fade' );
		$items = [
			$this->item( 'code' ),
			$this->item( 'code', 'load', [ 'fires_event' => [ '$$type' => 'string', 'value' => 'hero-ready' ] ] ),
			$this->item( 'fade', 'event', [ 'event' => [ '$$type' => 'string', 'value' => 'hero-ready' ] ] ),
			$this->item( 'slide', 'load', [ 'fires_event' => [ '$$type' => 'string', 'value' => 'spoofed' ] ] ),
			$preset_item,
		];

		// Act.
		$result = Untrusted_Code_Effects::remove( $items, $post_id );

		// Assert.
		$this->assertSame( [ $preset_item ], $result );
	}

	public function test_remove__re_enables_code_effects_after_trusted_user_saves_post_again() {
		// Arrange.
		$post_id = $this->post_last_edited_by( 'author' );
		$items = [ $this->item( 'code' ), $this->item( 'fade' ) ];

		// Act & Assert (untrusted).
		$this->assertCount( 1, Untrusted_Code_Effects::remove( $items, $post_id ) );

		// Arrange (trusted user saves again).
		$admin_id = self::factory()->user->create( [ 'role' => 'administrator' ] );
		if ( is_multisite() ) {
			grant_super_admin( $admin_id );
		}
		update_post_meta( $post_id, Custom_Attributes_Trust::LAST_EDITOR_META_KEY, $admin_id );

		// Act & Assert (trusted again).
		$this->assertSame( $items, Untrusted_Code_Effects::remove( $items, $post_id ) );
	}

	public function experiment_states_provider(): array {
		return [
			'experiment active' => [ true ],
			'experiment inactive' => [ false ],
		];
	}

	/**
	 * @dataProvider experiment_states_provider
	 */
	public function test_frontend_collector__strips_untrusted_code_effects_and_keeps_presets( bool $experiment_active ) {
		// Arrange.
		$this->set_code_interactions_experiment( $experiment_active );
		$post_id = $this->post_last_edited_by( 'author' );
		$preset_item = $this->item( 'fade' );
		$elements = $this->elements_with_interactions( 'el-1', [
			$this->item( 'code' ),
			$this->item( 'fade', 'event', [ 'event' => [ '$$type' => 'string', 'value' => 'my-event' ] ] ),
			$preset_item,
		] );
		$handler = new Interactions_Frontend_Handler();

		// Act.
		$handler->collect_document_interactions( $elements, $post_id );

		// Assert.
		$this->assertSame( [ $preset_item ], Interactions_Collector::instance()->get( 'el-1' ) );
	}

	/**
	 * @dataProvider experiment_states_provider
	 */
	public function test_frontend_collector__strips_untrusted_code_effects_from_cached_rows( bool $experiment_active ) {
		// Arrange.
		$this->set_code_interactions_experiment( $experiment_active );
		$post_id = $this->post_last_edited_by( 'author' );
		$preset_item = $this->item( 'fade' );
		$cached_items = [
			$this->item( 'code' ),
			$this->item( 'code', 'load', [ 'fires_event' => [ '$$type' => 'string', 'value' => 'cached-event' ] ] ),
			$this->item( 'fade', 'event', [ 'event' => [ '$$type' => 'string', 'value' => 'cached-event' ] ] ),
			$preset_item,
		];
		update_post_meta( $post_id, Interactions_Postmeta::META_KEY, [ 'el-cached' => $cached_items ] );
		$handler = new Interactions_Frontend_Handler();

		// Act.
		$handler->collect_document_interactions( [ [ 'id' => 'el-cached' ] ], $post_id );

		// Assert.
		$this->assertSame( [ $preset_item ], Interactions_Collector::instance()->get( 'el-cached' ) );
	}

	/**
	 * @dataProvider experiment_states_provider
	 */
	public function test_preview_config__marks_untrusted_post_as_untrusted_even_for_admin( bool $experiment_active ) {
		// Arrange.
		$this->set_code_interactions_experiment( $experiment_active );
		$this->act_as_admin();
		$post_id = $this->post_last_edited_by( 'author' );
		$module = new Module();

		// Act.
		$config = $module->get_preview_config( $post_id );

		// Assert.
		$this->assertFalse( $config['codeEffectsTrusted'] );
		$this->assertFalse( $config['codeInteractionsEnabled'] );
		$this->assertFalse( $config['eventTriggerSupported'] );
	}

	/**
	 * @dataProvider experiment_states_provider
	 */
	public function test_preview_config__marks_trusted_post_as_trusted( bool $experiment_active ) {
		// Arrange.
		$this->set_code_interactions_experiment( $experiment_active );
		$post_id = $this->post_last_edited_by( 'administrator' );
		$module = new Module();

		// Act.
		$config = $module->get_preview_config( $post_id );

		// Assert.
		$this->assertTrue( $config['codeEffectsTrusted'] );
		$this->assertTrue( $config['eventTriggerSupported'] );
		$this->assertSame( Module::is_code_interactions_active(), $config['codeInteractionsEnabled'] );
	}
}
