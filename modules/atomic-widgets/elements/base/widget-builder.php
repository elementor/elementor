<?php

namespace Elementor\Modules\AtomicWidgets\Elements\Base;

class Widget_Builder {
	use Has_Template_Interactions;
	use Has_Template_Part;

	protected $widget_type;
	protected $settings = [];
	protected $is_locked = false;
	protected $editor_settings = [];
	protected $meta = [];

	public static function make( string $widget_type ) {
		return new self( $widget_type );
	}

	private function __construct( string $widget_type ) {
		$this->widget_type = $widget_type;
	}

	public function settings( array $settings ) {
		$this->settings = $settings;
		return $this;
	}

	public function is_locked( $is_locked ) {
		$this->is_locked = $is_locked;
		return $this;
	}

	public function editor_settings( array $editor_settings ) {
		$this->editor_settings = $editor_settings;
		return $this;
	}

	public function meta( array $meta ) {
		$this->meta = $meta;
		return $this;
	}

	public function build() {
		$widget_data = [
			'elType' => 'widget',
			'widgetType' => $this->widget_type,
			'settings' => $this->settings,
			'isLocked' => $this->is_locked,
			'editor_settings' => $this->editor_settings,
		];

		if ( ! empty( $this->meta ) ) {
			$widget_data['meta'] = $this->meta;
		}

		return $this->add_interactions( $this->add_part( $widget_data ) );
	}
}
