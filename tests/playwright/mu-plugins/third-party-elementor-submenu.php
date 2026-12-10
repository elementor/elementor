<?php

if ( ! get_option( 'e_test_third_party_submenu' ) ) {
	return;
}

add_action( 'admin_menu', function () {
	add_submenu_page(
		'elementor',
		'Third Party Addon',
		'Third Party Addon',
		'manage_options',
		'e-test-third-party-addon',
		function () {
			echo '<div class="wrap"><h1>Third Party Addon</h1></div>';
		}
	);
}, 100 );
