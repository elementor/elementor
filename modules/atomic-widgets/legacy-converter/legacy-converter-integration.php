<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter;

use Elementor\Modules\AtomicWidgets\Logger\Logger;
use Elementor\Core\Experiments\Manager as Experiments_Manager;
use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Converts library templates to atomic elements when the editor inserts them, on sites with V4 enabled (this class
 * is registered by the atomic widgets module, which loads only then) and the experiment on. The user gets the
 * converted template as is, with nothing to choose.
 */
class Legacy_Converter_Integration {
	const EXPERIMENT_NAME = 'e_atomic_template_conversion';

	public function register_hooks(): void {
		$this->register_experiment();

		( new Legacy_Converter_Rest_Api() )->register_hooks();

		add_filter(
			'elementor/template-library/sources/remote/get_data',
			fn( $data, $args ) => $this->convert_template_data( $data, (array) $args ),
			10,
			2
		);
	}

	public static function is_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( self::EXPERIMENT_NAME );
	}

	private function register_experiment(): void {
		Plugin::$instance->experiments->add_feature( [
			'name' => self::EXPERIMENT_NAME,
			'title' => esc_html__( 'Atomic Template Conversion', 'elementor' ),
			'description' => esc_html__( 'Convert library templates to atomic elements when they are inserted in the editor.', 'elementor' ),
			'hidden' => true,
			'default' => Experiments_Manager::STATE_ACTIVE,
			'release_status' => Experiments_Manager::RELEASE_STATUS_DEV,
		] );
	}

	/**
	 * @param mixed $data The remote template data.
	 * @param array $args The request arguments.
	 *
	 * @return mixed The data, with converted `content` when anything was converted.
	 */
	public function convert_template_data( $data, array $args ) {
		if ( ! $this->should_convert( $data, $args ) ) {
			return $data;
		}

		try {
			$result = Legacy_Converter::make()->convert( $data['content'] );
		} catch ( \Throwable $e ) {
			// The original template is better than none.
			Logger::warning( 'Legacy template conversion failed: ' . $e->getMessage(), [
				'file' => $e->getFile(),
				'line' => $e->getLine(),
			] );

			return $data;
		}

		if ( ! self::converted_any( $result['report'] ) ) {
			return $data;
		}

		$data['content'] = $result['elements'];

		return $data;
	}

	private function should_convert( $data, array $args ): bool {
		return self::is_active()
			&& is_array( $data )
			&& ! empty( $data['content'] )
			&& is_array( $data['content'] )
			// Editor inserts only, not exports or other consumers of the remote source.
			&& filter_var( $args['edit_mode'] ?? false, FILTER_VALIDATE_BOOLEAN );
	}

	private static function converted_any( array $report ): bool {
		$counts = $report['counts'] ?? [];

		return ( $counts[ Conversion_Report::CONVERTED ] ?? 0 ) + ( $counts[ Conversion_Report::PARTIAL ] ?? 0 ) > 0;
	}
}
