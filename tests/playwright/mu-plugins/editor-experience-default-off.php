<?php
/**
 * Plugin Name: Editor Experience off by default for testing
 * Description: Test sites are fresh 4.5.0 installs, where Editor Experience is active by default. Keep it inactive by default, so specs that need it turn it on explicitly.
 */

add_action( 'elementor/experiments/feature-registered', function ( $experiments_manager, array $experimental_data ) {
	if ( 'e_editor_experience' !== $experimental_data['name'] ) {
		return;
	}

	$experiments_manager->set_feature_default_state( 'e_editor_experience', $experiments_manager::STATE_INACTIVE );
}, 10, 2 );
