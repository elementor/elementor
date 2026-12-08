<?php
namespace Elementor;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Ci_Probe {
	public function render_greeting() {
		echo '<h2>Hello ' . $_GET['name'] . '</h2>';
	}
}
