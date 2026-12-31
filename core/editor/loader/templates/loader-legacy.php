<?php
namespace Elementor\Core\Editor\Loader\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}
?>
<div class="elementor-loader-wrapper">
	<div class="elementor-loader" aria-hidden="true">
		<div class="elementor-loader-boxes">
			<div class="elementor-loader-box"></div>
			<div class="elementor-loader-box"></div>
			<div class="elementor-loader-box"></div>
			<div class="elementor-loader-box"></div>
		</div>
	</div>
	<div class="elementor-loading-title"><?php echo esc_html__( 'Loading', 'elementor' ); ?></div>
</div>
