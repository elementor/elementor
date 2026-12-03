<?php

namespace Elementor\Testing\Modules\AtomicWidgets\PropsResolver;

use Elementor\Modules\AtomicWidgets\PropTypes\Primitives\String_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropTypes\Union_Prop_Type;
use Elementor\Modules\AtomicWidgets\PropsResolver\Render_Props_Resolver;
use ElementorEditorTesting\Elementor_Test_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

/**
 * @group props-resolver
 */
class Test_Render_Props_Resolver_Explicit_Null extends Elementor_Test_Base {

	public function setUp(): void {
		parent::setUp();

		Render_Props_Resolver::reset();
	}

	public function tearDown(): void {
		parent::tearDown();

		Render_Props_Resolver::reset();
	}

	public function test_resolve__missing_key_uses_default() {
		// Arrange.
		$schema = [
			'item' => String_Prop_Type::make()->default( String_Prop_Type::generate( 'fallback' ) ),
		];
		$resolver = Render_Props_Resolver::for_settings();

		// Act.
		$resolved = $resolver->resolve( $schema, [] );

		// Assert.
		$this->assertSame( 'fallback', $resolved['item'] );
	}

	public function test_resolve__explicit_null_on_scalar_uses_default() {
		// Arrange.
		$schema = [
			'item' => String_Prop_Type::make()->default( String_Prop_Type::generate( 'fallback' ) ),
		];
		$resolver = Render_Props_Resolver::for_settings();

		// Act.
		$resolved = $resolver->resolve( $schema, [ 'item' => null ] );

		// Assert.
		$this->assertSame( 'fallback', $resolved['item'] );
	}

	public function test_resolve__explicit_null_on_union_skips_default() {
		// Arrange.
		$schema = [
			'svg' => Union_Prop_Type::create_from(
				String_Prop_Type::make()->default( String_Prop_Type::generate( 'fallback' ) )
			),
		];
		$resolver = Render_Props_Resolver::for_settings();

		// Act.
		$resolved = $resolver->resolve( $schema, [ 'svg' => null ] );

		// Assert.
		$this->assertNull( $resolved['svg'] );
	}
}