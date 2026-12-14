<?php

namespace Elementor\Modules\Interactions\Code_Effects;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Code_Effect_Post_Type {
	const CPT = 'elementor_code_effect';

	public function register() {
		add_action( 'init', [ $this, 'register_post_type' ] );
	}

	public function register_post_type() {
		register_post_type( self::CPT, [
			'label' => esc_html__( 'Code Effect', 'elementor' ),
			'public' => false,
			'supports' => [ 'title' ],
		] );
	}

	public static function ensure_registered(): void {
		if ( ! post_type_exists( self::CPT ) ) {
			( new self() )->register_post_type();
		}
	}
}