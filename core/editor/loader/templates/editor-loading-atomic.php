<?php
namespace Elementor\Core\Editor\Loader\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}
?>

<div id="elementor-loading" class="e-atomic-loading">
	<div class="e-atomic-loader" role="status" aria-label="<?php echo esc_attr__( 'Loading', 'elementor' ); ?>">
		<div class="e-atomic-loader__mark" aria-hidden="true">
			<svg class="e-atomic-loader__ring" viewBox="0 0 100 100" focusable="false">
				<circle class="e-atomic-loader__ring-track" cx="50" cy="50" r="48" pathLength="1" />
				<circle class="e-atomic-loader__ring-arc e-atomic-loader__ring-arc--soft" cx="50" cy="50" r="48" pathLength="1" />
				<circle class="e-atomic-loader__ring-arc" cx="50" cy="50" r="48" pathLength="1" />
			</svg>
			<div class="e-atomic-loader__glyph">
				<span class="e-atomic-loader__bar"></span>
				<span class="e-atomic-loader__bar"></span>
				<span class="e-atomic-loader__bar"></span>
				<span class="e-atomic-loader__bar"></span>
			</div>
		</div>
	</div>
</div>
