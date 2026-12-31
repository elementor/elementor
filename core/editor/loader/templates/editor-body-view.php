<?php
namespace Elementor\Core\Editor\Loader\Templates;

use Elementor\Core\Editor\Loader\Editor_Loading;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

$notice = Plugin::$instance->editor->notice_bar->get_notice();
$is_atomic_editor = Editor_Loading::is_atomic();
?>

<div id="elementor-loading"<?php echo $is_atomic_editor ? ' class="e-atomic-loading"' : ''; ?>>
	<?php Editor_Loading::print_loader(); ?>
</div>

<h1 class="elementor-screen-only"><?php printf(
	/* translators: %s: Page title. */
	esc_html__( 'Edit "%s" with Elementor', 'elementor' ),
	esc_html( get_the_title() )
); ?></h1>

<div id="elementor-editor-wrapper-v2"></div>

<div id="elementor-editor-wrapper">
	<aside id="elementor-panel" class="elementor-panel" aria-labelledby="elementor-panel-header-title"></aside>
	<main id="elementor-preview" aria-label="<?php echo esc_attr__( 'Preview', 'elementor' ); ?>">
		<div id="elementor-responsive-bar"></div>
		<div id="elementor-preview-responsive-wrapper" class="elementor-device-desktop elementor-device-rotate-portrait">
			<?php if ( $is_atomic_editor ) { ?>
			<div id="elementor-preview-loading" class="e-atomic-preview-loading">
				<?php Editor_Loading::print_ring( 'e-atomic-preview-loading__ring' ); ?>
			</div>
			<?php } else { ?>
			<div id="elementor-preview-loading">
				<i class="eicon-loading eicon-animation-spin" aria-hidden="true"></i>
			</div>
			<?php } ?>
			<?php if ( $notice ) {
				$notice->render();
			} // IFrame will be created here by the Javascript later. ?>
		</div>
	</main>
	<aside id="elementor-navigator" aria-labelledby="elementor-navigator__header__title"></aside>
</div>
