<?php
namespace Elementor\Core\Editor\Loader\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

// The ring shared by the Editor V4 loaders: a track with a two-tone arc that draws around it.
$ring_class = isset( $ring_class ) ? $ring_class : '';
?>
<svg class="e-atomic-ring <?php echo esc_attr( $ring_class ); ?>" viewBox="0 0 100 100" focusable="false" aria-hidden="true">
	<circle class="e-atomic-ring__track" cx="50" cy="50" r="48" pathLength="1" />
	<circle class="e-atomic-ring__arc e-atomic-ring__arc--soft" cx="50" cy="50" r="48" pathLength="1" />
	<circle class="e-atomic-ring__arc" cx="50" cy="50" r="48" pathLength="1" />
</svg>
