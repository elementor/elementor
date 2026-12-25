<?php

namespace Elementor\Modules\Promotions\Widgets;

use Elementor\Plugin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Atomic_Form_Widget_Promotion {

	public function register(): void {
		add_filter( 'elementor/editor/localize_settings', [ $this, 'add_promotion_data' ] );
	}

	private function is_active(): bool {
		return Plugin::$instance->experiments->is_feature_active( 'e_atomic_elements' );
	}

	public function add_promotion_data( array $settings ): array {
		if ( ! current_user_can( 'manage_options' ) || ! $this->is_active() ) {
			return $settings;
		}

		if ( ! isset( $settings['atomicWidgetPromotions'] ) ) {
			$settings['atomicWidgetPromotions'] = [];
		}

		$settings['atomicWidgetPromotions'][] = [
			'type' => 'atomic-form',
			'cardType' => 'atomic',
			'widgets' => $this->get_widgets(),
			'content' => $this->get_promotion_content(),
		];

		return $settings;
	}

	private function get_widgets(): array {
		return [
			[
				'name' => 'e-form',
				'title' => __( 'Atomic Form', 'elementor' ),
				'icon' => 'eicon-atomic-form',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-input',
				'title' => __( 'Input', 'elementor' ),
				'icon' => 'eicon-atomic-input',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-label',
				'title' => __( 'Label', 'elementor' ),
				'icon' => 'eicon-atomic-label',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-textarea',
				'title' => __( 'Text area', 'elementor' ),
				'icon' => 'eicon-atomic-text-area',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-submit-button',
				'title' => __( 'Submit button', 'elementor' ),
				'icon' => 'eicon-atomic-submit-button',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-checkbox',
				'title' => __( 'Checkbox', 'elementor' ),
				'icon' => 'eicon-atomic-checkbox',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-radio-button',
				'title' => __( 'Radio button', 'elementor' ),
				'icon' => 'eicon-atomic-radiobutton',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-date-picker',
				'title' => __( 'Date picker', 'elementor' ),
				'icon' => 'eicon-atomic-date-picker',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-time-picker',
				'title' => __( 'Time picker', 'elementor' ),
				'icon' => 'eicon-atomic-time-picker',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-select',
				'title' => __( 'Select', 'elementor' ),
				'icon' => 'eicon-atomic-select',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-file-upload',
				'title' => __( 'File Upload', 'elementor' ),
				'icon' => 'eicon-atomic-file-upload',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-hidden',
				'title' => __( 'Hidden', 'elementor' ),
				'icon' => 'eicon-atomic-form-hidden',
				'categories' => '["atomic-form"]',
			],
			[
				'name' => 'e-form-honeypot',
				'title' => __( 'Honeypot', 'elementor' ),
				'icon' => 'eicon-atomic-form-honeypot',
				'categories' => '["atomic-form"]',
			],
		];
	}

	private function get_promotion_content(): array {
		return [
			'title' => __( 'Atomic form', 'elementor' ),
			'content' => __( 'Design fully customized forms to capture leads without compromising on style.', 'elementor' ),
			'ctaText' => __( 'Upgrade now', 'elementor' ),
			'animation' => 'atomic-form-animation',
			'widgetCtaUrl' => 'https://go.elementor.com/go-pro-atomic-form-modal/',
			'sectionCtaUrl' => 'https://go.elementor.com/go-pro-atomic-form-section/',
		];
	}
}
