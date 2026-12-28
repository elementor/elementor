<?php

namespace Elementor\Modules\AtomicWidgets\LegacyConverter\Mappers;

use Elementor\Modules\AtomicWidgets\LegacyConverter\Conversion_Context;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Legacy_Css_Collector;
use Elementor\Modules\AtomicWidgets\LegacyConverter\Style_Router;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Pro Form → `e-form`, one column `e-flexbox` per field (label + control) sized to the legacy field width, then
 * the submit button and the success and error messages.
 *
 * The field controls (`e-form-input`, `e-form-select`…) are Pro atomic elements; a site without them keeps the
 * legacy form. Field spacing is padding and negative margins in legacy; here it is the form's flex gap, so a field
 * of W% becomes `calc(W% - gap × (1 - W/100))`.
 */
class Form_Mapper extends Widget_Mapper_Base {
	const FIELD = 'field';
	const LABEL = 'label';
	const OPTION_LABEL = 'option-label';
	const CONTROL = 'control';
	const BUTTON = 'button';
	const BUTTON_WRAP = 'button-wrap';
	const MESSAGE = 'message';
	const HTML = 'html';

	const DEFAULT_GAP = '10px';

	const INPUT_TYPES = [ 'text', 'email', 'tel', 'url', 'number', 'password' ];

	/**
	 * `.elementor-field-textual.elementor-size-*` in the legacy stylesheet.
	 */
	const FIELD_SIZES = [
		'xs' => [ '13px', '4px 12px', '33px', '2px' ],
		'sm' => [ '15px', '5px 14px', '40px', '3px' ],
		'md' => [ '16px', '6px 16px', '47px', '4px' ],
		'lg' => [ '18px', '7px 20px', '59px', '5px' ],
		'xl' => [ '20px', '8px 24px', '72px', '6px' ],
	];

	const ACTIONS = [
		'email' => 'email',
		'redirect' => 'redirect',
		'webhook' => 'webhook',
		'collect_submissions' => 'collect-submissions',
		'save-to-database' => 'collect-submissions',
	];

	const REQUIRED_TYPES = [ 'e-form', 'e-form-input', 'e-form-label', 'e-form-submit-button' ];

	/**
	 * The legacy `mark_required` switch writes an asterisk after each required field's label (the escaped-html prop
	 * keeps the span, not its attributes).
	 */
	const REQUIRED_MARK = ' <span>*</span>';

	private bool $mark_required = false;

	public function get_legacy_type(): string {
		return 'form';
	}

	protected function get_selector_routes(): array {
		$routes = [
			' .elementor-field-group > label' => self::base( self::LABEL ),
			' .elementor-field-group > .elementor-field-label' => self::base( self::LABEL ),
			' .elementor-field-subgroup label' => self::base( self::OPTION_LABEL ),
			' .elementor-field-group .elementor-field' => self::base( self::CONTROL ),
			' .elementor-field-group .elementor-field:not(.elementor-select-wrapper)' => self::base( self::CONTROL ),
			' .elementor-field-group .elementor-select-wrapper select' => self::base( self::CONTROL ),
			' .elementor-field-type-html' => self::base( self::HTML ),
			' .elementor-button' => self::base( self::BUTTON ),
			' .elementor-button[type="submit"]' => self::base( self::BUTTON ),
			' .elementor-button:hover' => self::hover( self::BUTTON ),
			' .elementor-button[type="submit"]:hover' => self::hover( self::BUTTON ),
			' .elementor-message' => self::base( self::MESSAGE ),
			' .elementor-message.elementor-message-success' => self::base( self::MESSAGE ),
		];

		// Read from the settings, or no atomic counterpart (steps, reCAPTCHA, select arrow, button icons).
		foreach ( [
			' .elementor-field-group',
			' .elementor-form-fields-wrapper',
			' .elementor-field-group.recaptcha_v3-bottomleft',
			' .elementor-field-group.recaptcha_v3-bottomright',
			' .elementor-labels-inline .elementor-field-group > label',
			'body .elementor-labels-above .elementor-field-group > label',
			' .elementor-labels-above .elementor-field-group > label',
			' .elementor-field-group .elementor-select-wrapper::before',
			' .e-form__buttons__wrapper__button-next',
			' .e-form__buttons__wrapper__button-previous',
			' .e-form__buttons__wrapper__button-next:hover',
			' .e-form__buttons__wrapper__button-previous:hover',
			' .elementor-button[type="submit"] svg *',
			' .elementor-button[type="submit"]:hover svg *',
			' .elementor-button svg',
			' .elementor-button .elementor-button-content-wrapper',
			' .elementor-message.elementor-message-danger',
			' .elementor-message.elementor-help-inline',
			' .e-form__indicators',
			'body .legacy-wrapper .elementor-labels-above .elementor-field-group > label',
			' .e-form__indicators__indicator',
			' .e-form__indicators__indicator__progress',
			' .e-form__indicators__indicator__progress__meter',
			' .e-form__indicators__indicator--state-inactive',
			' .e-form__indicators__indicator--state-active',
			' .e-form__indicators__indicator--state-completed',
			' .e-form__indicators__indicator__separator',
		] as $selector ) {
			$routes[ $selector ] = false;
		}

		// The step indicators (multi-step forms are reported) and the button icon's layout (the icon is left out).
		$routes['~e-form__indicators'] = false;
		$routes['~elementor-button-content-wrapper|elementor-button span'] = false;

		return $routes;
	}

	protected function get_variable_routes(): array {
		$routes = parent::get_variable_routes();

		foreach ( [ 'indicators-spacing', 'indicator-padding', 'indicator-inactive-secondary-color', 'indicator-active-secondary-color', 'indicator-completed-secondary-color', 'divider-width', 'divider-gap', 'indicator-inactive-primary-color', 'indicator-active-primary-color', 'indicator-completed-primary-color', 'divider-color', 'indicator-icon-size' ] as $name ) {
			$routes[ '--e-form-steps-' . $name ] = false;
		}

		return $routes;
	}

	public function map( array $node, array $children, Conversion_Context $context ): ?array {
		foreach ( self::REQUIRED_TYPES as $type ) {
			if ( ! Conversion_Context::has_type( $type ) ) {
				$context->note( 'Atomic form fields need Elementor Pro' );
				return null;
			}
		}

		$settings = $node['settings'] ?? [];
		$fields = is_array( $settings['form_fields'] ?? null ) ? $settings['form_fields'] : [];
		$router = $this->route_styles( $node, $context );

		if ( ! $router ) {
			return null;
		}

		if ( empty( $fields ) ) {
			$context->note( 'The form has no fields' );

			return null;
		}

		$gaps = $this->lay_out( $router, $settings );
		$show_labels = 'true' === ( $settings['show_labels'] ?? 'true' ) || 'yes' === ( $settings['show_labels'] ?? '' );

		if ( 'inline' === ( $settings['label_position'] ?? 'above' ) ) {
			$context->note( 'Inline labels were placed above their fields' );
		}

		$this->mark_required = ! empty( $settings['mark_required'] );

		$items = [];

		foreach ( $fields as $field ) {
			$field_nodes = $this->make_field( $field, $show_labels, $router, $context );

			if ( null === $field_nodes ) {
				continue;
			}

			$items[] = Conversion_Context::named(
				$context->make_node( 'e-flexbox', [], $this->field_css( $field, $gaps, $router, 'field-' . count( $items ) ), $field_nodes ),
				(string) ( $field['field_label'] ?? '' ),
				'' !== (string) ( $field['custom_id'] ?? '' ) ? (string) $field['custom_id'] : sprintf( 'Field %d', count( $items ) + 1 )
			);
		}

		$items[] = $this->make_button( $settings, $router, $gaps, $context );

		foreach ( $this->make_messages( $settings, $router, $context ) as $message ) {
			$items[] = $message;
		}

		return [
			$context->make_node( 'e-form', [
				'form-name' => (string) ( $settings['form_name'] ?? '' ),
				'actions-after-submit' => $this->actions( $settings, $context ),
				'redirect_url' => (string) ( $settings['redirect_to'] ?? '' ),
				'webhook_url' => (string) ( $settings['webhooks'] ?? '' ),
			], $router->css( self::ROOT ), $items, $node['id'] ?? null ),
		];
	}

	/**
	 * @return array<string, string> breakpoint → column gap.
	 */
	private function lay_out( Style_Router $router, array $settings ): array {
		$router->set( self::ROOT, 'display', 'flex' );
		$router->set( self::ROOT, 'flex-direction', 'row' );
		$router->set( self::ROOT, 'flex-wrap', 'wrap' );
		$router->set( self::ROOT, 'align-items', 'flex-end' );

		$column_gaps = [];

		foreach ( [ Legacy_Css_Collector::DESKTOP, 'tablet', 'mobile' ] as $breakpoint ) {
			$suffix = Legacy_Css_Collector::DESKTOP === $breakpoint ? '' : '_' . $breakpoint;
			$column = self::size( $settings[ 'column_gap' . $suffix ] ?? null );
			$row = self::size( $settings[ 'row_gap' . $suffix ] ?? null );

			if ( Legacy_Css_Collector::DESKTOP === $breakpoint ) {
				$column = $column ?? self::DEFAULT_GAP;
				$row = $row ?? self::DEFAULT_GAP;
			}

			if ( $column || $row ) {
				$router->set( self::ROOT, 'row-gap', $row ?? $router->cascaded( self::ROOT, 'row-gap', $breakpoint ), $breakpoint );
				$router->set( self::ROOT, 'column-gap', $column ?? $router->cascaded( self::ROOT, 'column-gap', $breakpoint ), $breakpoint );
			}

			$column_gaps[ $breakpoint ] = $column ?? ( $column_gaps['tablet'] ?? $column_gaps[ Legacy_Css_Collector::DESKTOP ] );

			$label_gap = self::size( $settings[ 'label_spacing' . $suffix ] ?? null );

			if ( $label_gap || Legacy_Css_Collector::DESKTOP === $breakpoint ) {
				$router->set( self::FIELD, 'gap', $label_gap ?? '0px', $breakpoint );
			}
		}

		$router->gaps_to_shorthand( self::ROOT, self::DEFAULT_GAP );

		$size = self::FIELD_SIZES[ $settings['input_size'] ?? 'sm' ] ?? self::FIELD_SIZES['sm'];
		$router->add_default( self::CONTROL, 'font-size', $size[0] );
		$router->add_default( self::CONTROL, 'padding', $size[1] );
		$router->add_default( self::CONTROL, 'min-height', $size[2] );
		$router->add_default( self::CONTROL, 'border-radius', $size[3] );
		$router->add_default( self::CONTROL, 'border-style', 'solid' );
		$router->add_default( self::CONTROL, 'border-width', '1px' );
		$router->add_default( self::CONTROL, 'border-color', '#69727d' );
		$router->add_default( self::CONTROL, 'color', '#1f2124' );
		$router->add_default( self::CONTROL, 'background-color', 'transparent' );
		$router->add_default( self::CONTROL, 'width', '100%' );
		$router->add_default( self::CONTROL, 'line-height', '1.4' );

		if ( $router->has( self::CONTROL, 'border-width' ) && ! $router->has( self::CONTROL, 'border-style' ) ) {
			$router->set( self::CONTROL, 'border-style', 'solid' );
		}

		$button_size = Button_Mapper::BUTTON_SIZES[ $settings['button_size'] ?? 'sm' ] ?? Button_Mapper::BUTTON_SIZES['sm'];
		$router->add_default( self::BUTTON, 'font-size', $button_size[0] );
		$router->add_default( self::BUTTON, 'padding', $button_size[1] );
		$router->add_default( self::BUTTON, 'border-radius', $button_size[2] );
		$router->add_default( self::BUTTON, 'background-color', '#69727d' );
		$router->add_default( self::BUTTON, 'color', '#ffffff' );
		$router->add_default( self::BUTTON, 'min-height', $size[2] );
		$router->set( self::BUTTON, 'width', '100%' );

		return $column_gaps;
	}

	/**
	 * The shared field style (column, label gap) plus this field's width per breakpoint.
	 */
	private function field_css( array $field, array $gaps, Style_Router $router, string $target ): string {
		$router->copy_target( self::FIELD, $target );
		$router->set( $target, 'display', 'flex' );
		$router->set( $target, 'flex-direction', 'column' );
		$router->set( $target, 'align-items', 'stretch' );

		foreach ( self::column_widths( $field, 'width', $gaps ) as $breakpoint => $width ) {
			$router->set( $target, 'width', $width, $breakpoint );
		}

		return $router->css( $target );
	}

	/**
	 * A legacy form column's width per breakpoint. Tablet keeps the desktop width unless it has its own; below
	 * 767px a legacy column is 100% wide unless it has a mobile width (`.elementor-column { width: 100% }`).
	 *
	 * @return array<string, string> breakpoint → CSS width.
	 */
	private static function column_widths( array $settings, string $key, array $gaps ): array {
		$desktop = (string) ( $settings[ $key ] ?? '100' );
		$tablet = (string) ( $settings[ $key . '_tablet' ] ?? '' );
		$mobile = (string) ( $settings[ $key . '_mobile' ] ?? '' );

		return [
			Legacy_Css_Collector::DESKTOP => self::width_value( $desktop, $gaps[ Legacy_Css_Collector::DESKTOP ] ),
			'tablet' => self::width_value( '' !== $tablet ? $tablet : $desktop, $gaps['tablet'] ),
			'mobile' => self::width_value( '' !== $mobile ? $mobile : '100', $gaps['mobile'] ),
		];
	}

	private static function width_value( $percent, string $gap ): string {
		$percent = (float) ( '' === $percent ? 100 : $percent );

		if ( $percent >= 100 ) {
			return '100%';
		}

		return sprintf( 'calc(%s%% - %s * %s)', $percent, $gap, round( 1 - $percent / 100, 4 ) );
	}

	private function make_field( array $field, bool $show_labels, Style_Router $router, Conversion_Context $context ): ?array {
		$type = (string) ( $field['field_type'] ?? 'text' );
		$id = 'form-field-' . self::field_id( $field );
		$label_text = (string) ( $field['field_label'] ?? '' );
		$required = ! empty( $field['required'] );
		$nodes = [];

		if ( $show_labels && '' !== trim( $label_text ) && ! in_array( $type, [ 'hidden', 'html', 'acceptance', 'honeypot', 'recaptcha', 'recaptcha_v3', 'step' ], true ) ) {
			$nodes[] = $context->make_node( 'e-form-label', [
				'text' => $this->mark_required && $required ? $label_text . self::REQUIRED_MARK : $label_text,
				'input-id' => $id,
			], $router->css( self::LABEL ) );
		}

		$control_css = $router->css( self::CONTROL );
		$placeholder = (string) ( $field['placeholder'] ?? '' );

		switch ( $type ) {
			case 'textarea':
				if ( ! self::field_element( 'e-form-textarea', $type, $context ) ) {
					return null;
				}

				$nodes[] = $context->make_node( 'e-form-textarea', [
					'placeholder' => $placeholder,
					'rows' => (int) ( $field['rows'] ?? 4 ),
					'required' => $required,
					'_cssid' => $id,
				], $control_css );
				break;

			case 'select':
				if ( ! self::field_element( 'e-form-select', $type, $context ) ) {
					return null;
				}

				$nodes[] = $context->make_node( 'e-form-select', [
					'name' => $id,
					'options' => self::options( (string) ( $field['field_options'] ?? '' ) ),
					'required' => $required,
					'multiple' => ! empty( $field['allow_multiple'] ),
					'_cssid' => $id,
				], $control_css );
				break;

			case 'checkbox':
			case 'radio':
				$element = self::field_element( 'checkbox' === $type ? 'e-form-checkbox' : 'e-form-radio-button', $type, $context );

				if ( ! $element ) {
					return null;
				}

				// A required legacy checkbox group needs one box ticked; per-box `required` would need every box.
				if ( $required && 'checkbox' === $type ) {
					$context->note( 'A required checkbox group became optional' );
				}

				foreach ( self::option_rows( (string) ( $field['field_options'] ?? '' ) ) as $index => [ $text, $value ] ) {
					$option_id = $id . '-' . $index;
					$nodes[] = $context->make_node( 'e-flexbox', [], 'display: flex; flex-direction: row; align-items: center; gap: 6px;', [
						$context->make_node( $element, [
							'name' => $id,
							'value' => $value,
							'required' => $required && 'radio' === $type,
							'_cssid' => $option_id,
						] ),
						$context->make_node( 'e-form-label', [
							'text' => $text,
							'input-id' => $option_id,
						], $router->css( self::OPTION_LABEL ) ),
					] );
				}
				break;

			case 'acceptance':
				if ( ! self::field_element( 'e-form-checkbox', $type, $context ) ) {
					return null;
				}

				$nodes[] = $context->make_node( 'e-flexbox', [], 'display: flex; flex-direction: row; align-items: center; gap: 6px;', [
					$context->make_node( 'e-form-checkbox', [
						'name' => $id,
						'required' => $required,
						'checked' => ! empty( $field['checked_by_default'] ),
						'has-default-value' => ! empty( $field['checked_by_default'] ),
						'_cssid' => $id,
					] ),
					$context->make_node( 'e-form-label', [
						'text' => (string) ( $field['acceptance_text'] ?? $label_text ),
						'input-id' => $id,
					], $router->css( self::OPTION_LABEL ) ),
				] );
				break;

			case 'date':
			case 'time':
				$element = 'date' === $type ? 'e-form-date-picker' : 'e-form-time-picker';

				if ( ! Conversion_Context::has_type( $element ) ) {
					$nodes[] = $context->make_node( 'e-form-input', [
						'type' => 'text',
						'placeholder' => $placeholder,
						'required' => $required,
						'_cssid' => $id,
					], $control_css );
					break;
				}

				$nodes[] = $context->make_node( $element, [
					'required' => $required,
					'_cssid' => $id,
				], $control_css );
				break;

			case 'upload':
				if ( ! self::field_element( 'e-form-file-upload', $type, $context ) ) {
					return null;
				}

				$multiple = ! empty( $field['allow_multiple_upload'] );
				$max_size = (float) ( $field['file_sizes'] ?? 0 );
				$max_files = (int) ( $field['max_files'] ?? 0 );
				$attachment_type = (string) ( $field['attachment_type'] ?? '' );

				// The legacy restrictions carry over; an unset one keeps the atomic default.
				$nodes[] = $context->make_node( 'e-form-file-upload', [
					'required' => $required,
					'multiple' => $multiple,
					'file-types' => trim( (string) ( $field['file_types'] ?? '' ) ),
					'max-file-size' => $max_size > 0 ? $max_size : null,
					'max-files' => $multiple && $max_files > 0 ? $max_files : null,
					'attachment-type' => in_array( $attachment_type, [ 'link', 'attach', 'both' ], true ) ? $attachment_type : null,
					'_cssid' => $id,
				] );
				break;

			case 'hidden':
				if ( ! self::field_element( 'e-form-hidden', $type, $context ) ) {
					return null;
				}

				return [
					$context->make_node( 'e-form-hidden', [
						'label' => $label_text,
						'value' => (string) ( $field['field_value'] ?? '' ),
						'_cssid' => $id,
					] ),
				];

			case 'html':
				// An empty paragraph would show its placeholder text.
				if ( '' === trim( (string) ( $field['field_html'] ?? '' ) ) ) {
					return null;
				}

				return [
					$context->make_node( 'e-paragraph', [
						'paragraph' => (string) $field['field_html'],
						'tag' => 'p',
					], $router->css( self::HTML ) ),
				];

			case 'honeypot':
				return Conversion_Context::has_type( 'e-form-honeypot' ) ? [ $context->make_node( 'e-form-honeypot', [] ) ] : null;

			case 'recaptcha':
			case 'recaptcha_v3':
			case 'step':
				$context->note( sprintf( 'The "%s" form field was left out', $type ) );
				return null;

			default:
				if ( ! in_array( $type, self::INPUT_TYPES, true ) ) {
					$context->note( sprintf( 'The "%s" form field became a text input', $type ) );
					$type = 'text';
				}

				$nodes[] = $context->make_node( 'e-form-input', [
					'type' => $type,
					'placeholder' => $placeholder,
					'required' => $required,
					'value' => (string) ( $field['field_value'] ?? '' ),
					'has-default-value' => '' !== (string) ( $field['field_value'] ?? '' ),
					'_cssid' => $id,
				], $control_css );
		}

		return $nodes;
	}

	/**
	 * The id a field's inputs and labels share: the custom id, else the repeater id. Legacy stores a blank custom
	 * id for most fields, which must not make every field "form-field-".
	 */
	private static function field_id( array $field ): string {
		foreach ( [ 'custom_id', '_id' ] as $key ) {
			$value = trim( (string) ( $field[ $key ] ?? '' ) );

			if ( '' !== $value ) {
				return $value;
			}
		}

		return Conversion_Context::generate_id();
	}

	/**
	 * The atomic element a field type needs, or null (with a note) when the Pro version on the site lacks it:
	 * only the baseline input, label and button are required for the form as a whole.
	 */
	private static function field_element( string $element, string $type, Conversion_Context $context ): ?string {
		if ( Conversion_Context::has_type( $element ) ) {
			return $element;
		}

		$context->note( sprintf( 'The "%s" form field was left out: %s is not available', $type, $element ) );

		return null;
	}

	private function make_button( array $settings, Style_Router $router, array $gaps, Conversion_Context $context ): array {
		$widths = self::column_widths( $settings, 'button_width', $gaps );
		$wrapper = [];
		$align = 'stretch';

		// The alignment is responsive (`elementor-mobile-button-align-*`); each breakpoint inherits the wider one.
		$suffixes = [
			Legacy_Css_Collector::DESKTOP => '',
			'tablet' => '_tablet',
			'mobile' => '_mobile',
		];

		foreach ( $suffixes as $breakpoint => $suffix ) {
			$own = (string) ( $settings[ 'button_align' . $suffix ] ?? '' );
			$align = '' !== $own ? $own : $align;
			$justify = [
				'start' => 'flex-start',
				'center' => 'center',
				'end' => 'flex-end',
			][ $align ] ?? 'flex-start';

			$router->set( self::BUTTON, 'width', 'stretch' === $align ? '100%' : 'auto', $breakpoint );
			$wrapper[ $breakpoint ] = 'justify-content: ' . $justify . '; width: ' . $widths[ $breakpoint ] . ';';
		}

		$button = $context->make_node( 'e-form-submit-button', [
			'text' => (string) ( $settings['button_text'] ?? '' ),
		], $router->css( self::BUTTON ) );

		$css = 'display: flex; flex-direction: row; ' . $wrapper[ Legacy_Css_Collector::DESKTOP ]
			. ' @media(--tablet) { ' . $wrapper['tablet'] . ' }'
			. ' @media(--mobile) { ' . $wrapper['mobile'] . ' }';

		return Conversion_Context::named( $context->make_node( 'e-flexbox', [], $css, [ $button ] ), 'Submit' );
	}

	private function make_messages( array $settings, Style_Router $router, Conversion_Context $context ): array {
		$defaults = class_exists( '\ElementorPro\Modules\Forms\Classes\Ajax_Handler' )
			? \ElementorPro\Modules\Forms\Classes\Ajax_Handler::get_default_messages()
			: [];
		$is_custom = 'yes' === ( $settings['custom_messages'] ?? '' );
		$messages = [];

		foreach ( [
			'e-form-success-message' => [ 'success_message', 'success' ],
			'e-form-error-message' => [ 'error_message', 'error' ],
		] as $type => [ $key, $default_key ] ) {
			$text = $is_custom && ! empty( $settings[ $key ] ) ? $settings[ $key ] : ( $defaults[ $default_key ] ?? '' );

			if ( '' === $text || ! Conversion_Context::has_type( $type ) ) {
				continue;
			}

			$messages[] = Conversion_Context::named( $context->make_node( $type, [], '', [
				$context->make_node( 'e-paragraph', [
					'paragraph' => (string) $text,
					'tag' => 'p',
				], $router->css( self::MESSAGE ) ),
			] ), 'success' === $default_key ? 'Success message' : 'Error message' );
		}

		return $messages;
	}

	/**
	 * Legacy's default (the key missing) is the email action. An explicitly empty or fully unsupported list can't be
	 * kept: a save drops an empty list and the atomic form then falls back to its own email default, so that is noted.
	 */
	private function actions( array $settings, Conversion_Context $context ): array {
		$legacy = array_key_exists( 'submit_actions', $settings )
			? ( is_array( $settings['submit_actions'] ) ? $settings['submit_actions'] : [] )
			: [ 'email' ];
		$actions = [];

		foreach ( $legacy as $action ) {
			if ( isset( self::ACTIONS[ $action ] ) ) {
				$actions[] = self::ACTIONS[ $action ];
			} else {
				$context->note( sprintf( 'The "%s" action after submit was left out', $action ) );
			}
		}

		if ( in_array( 'email', $actions, true ) ) {
			$context->note( 'Check the email action settings (recipient, subject) on the new form' );
		} elseif ( empty( $actions ) ) {
			$context->note( 'The form had no action after submit; the new form falls back to the email action' );
		}

		return [
			'$$type' => 'string-array',
			'value' => array_map( fn( $action ) => [
				'$$type' => 'string',
				'value' => $action,
			], array_values( array_unique( $actions ) ) ),
		];
	}

	private static function options( string $lines ): array {
		return [
			'$$type' => 'options',
			'value' => array_map( fn( $row ) => [
				'$$type' => 'key-value',
				'value' => [
					'key' => [
						'$$type' => 'string',
						'value' => $row[0],
					],
					'value' => [
						'$$type' => 'string',
						'value' => $row[1],
					],
				],
			], self::option_rows( $lines ) ),
		];
	}

	/**
	 * Legacy options are one per line, `Label|value` or just `Label`.
	 *
	 * @return array<int, array{0: string, 1: string}>
	 */
	private static function option_rows( string $lines ): array {
		$rows = [];

		foreach ( preg_split( '/\R/', $lines ) as $line ) {
			$line = trim( $line );

			if ( '' === $line ) {
				continue;
			}

			$parts = explode( '|', $line, 2 );
			$rows[] = [ trim( $parts[0] ), trim( $parts[1] ?? $parts[0] ) ];
		}

		return $rows;
	}

	private static function size( $value ): ?string {
		if ( ! is_array( $value ) || ! isset( $value['size'] ) || '' === $value['size'] ) {
			return null;
		}

		return $value['size'] . ( $value['unit'] ?? 'px' );
	}
}
