<?php

add_action( 'init', function () {
	if ( ! isset( $_GET['seed_motion'] ) ) {
		return;
	}

	$interaction = function ( $trigger, $effect, $type, $direction, $extra = [] ) {
		$animation = [
			'effect' => [ '$$type' => 'string', 'value' => $effect ],
			'type' => [ '$$type' => 'string', 'value' => $type ],
			'direction' => [ '$$type' => 'string', 'value' => $direction ],
			'timing_config' => [
				'$$type' => 'timing-config',
				'value' => [
					'duration' => [ '$$type' => 'number', 'value' => 1500 ],
					'delay' => [ '$$type' => 'number', 'value' => 0 ],
				],
			],
		];

		return [
			'$$type' => 'interaction-item',
			'value' => [
				'interaction_id' => [ '$$type' => 'string', 'value' => uniqid( 'i' ) ],
				'trigger' => [ '$$type' => 'string', 'value' => $trigger ],
				'animation' => [ '$$type' => 'animation-preset-props', 'value' => array_merge( $animation, $extra ) ],
			],
		];
	};

	$heading = function ( $id, $items = null ) {
		$element = [
			'id' => $id,
			'elType' => 'widget',
			'widgetType' => 'e-heading',
			'settings' => [],
			'elements' => [],
			'styles' => [],
			'version' => '0.0',
		];

		if ( $items ) {
			$element['interactions'] = wp_json_encode( [ 'version' => 1, 'items' => $items ] );
		}

		return $element;
	};

	$page = function ( $title, array $children ) {
		$data = [
			[
				'id' => 'wrap' . wp_rand(),
				'elType' => 'e-div-block',
				'settings' => [],
				'elements' => $children,
				'styles' => [],
				'version' => '0.0',
			],
		];

		$id = wp_insert_post( [
			'post_title' => $title,
			'post_status' => 'publish',
			'post_type' => 'page',
			'post_name' => sanitize_title( $title ),
		] );

		update_post_meta( $id, '_elementor_edit_mode', 'builder' );
		update_post_meta( $id, '_elementor_template_type', 'wp-page' );
		update_post_meta( $id, '_elementor_version', ELEMENTOR_VERSION );
		update_post_meta( $id, '_wp_page_template', 'elementor_canvas' );
		update_post_meta( $id, '_elementor_data', wp_slash( wp_json_encode( $data ) ) );

		return $id;
	};

	$fillers = function ( $count, $prefix ) use ( $heading ) {
		$out = [];
		for ( $i = 0; $i < $count; $i++ ) {
			$out[] = $heading( $prefix . $i );
		}
		return $out;
	};

	$presets = $page( 'motion presets', array_merge(
		[ $heading( 'hload', [ $interaction( 'load', 'fade', 'in', '' ) ] ) ],
		$fillers( 40, 'fa' ),
		[ $heading( 'hscroll', [ $interaction( 'scrollIn', 'slide', 'in', 'left' ) ] ) ],
		$fillers( 5, 'fb' )
	) );

	$code = $page( 'motion code effects', [
		$heading( 'hcode', [
			$interaction( 'load', 'fade', 'in', '', [
				'code_effect' => [ '$$type' => 'code-effect', 'value' => [] ],
			] ),
		] ),
	] );

	$drag = $page( 'motion drag', [
		$heading( 'hdrag', [ $interaction( 'drag', 'fade', 'in', '' ) ] ),
	] );

	wp_send_json( [
		'presets' => get_permalink( $presets ),
		'code' => get_permalink( $code ),
		'drag' => get_permalink( $drag ),
		'ids' => [ $presets, $code, $drag ],
	] );
} );
