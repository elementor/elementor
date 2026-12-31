<?php
namespace Elementor\Core\Editor\Loader\Templates;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}
?>
<div class="e-atomic-loader" role="status" aria-label="<?php echo esc_attr__( 'Loading', 'elementor' ); ?>">
	<div class="e-atomic-loader__mark" aria-hidden="true">
		<?php
		$ring_class = 'e-atomic-loader__ring';
		include __DIR__ . '/loader-ring.php';
		?>
		<div class="e-atomic-loader__glyph">
			<span class="e-atomic-loader__bar"></span>
			<span class="e-atomic-loader__bar"></span>
			<span class="e-atomic-loader__bar"></span>
			<span class="e-atomic-loader__bar"></span>
		</div>
	</div>
</div>
