<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\AtomicWidgets\Controls\Base\Atomic_Control_Base;
use Elementor\Modules\AtomicWidgets\DynamicTags\Dynamic_Prop_Types_Mapping;
use Elementor\Modules\AtomicWidgets\PropTypes\Contracts\Prop_Type;
use Elementor\Modules\AtomicWidgets\Styles\Style_Definition;
use Elementor\Modules\CompositeWidgets\Definitions\Builders\Style_Section;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widget_Definition {
	const SOURCE_CODE = 'code';
	const SOURCE_SITE = 'site';
	const ID_SEPARATOR = '/';
	const GROUP_SITE = 'elementor/site';
	const DEFAULT_VERSION = 1;
	const SETTINGS_KEY = 'settings';
	const SETTINGS_SCHEMA_KEY = 'schema';
	const SETTINGS_CONTROLS_KEY = 'controls';
	const EVENTS_KEY = 'events';
	const EVENT_NAME_KEY = 'name';
	const EVENT_PART_KEY = 'part';
	const EVENT_LABEL_KEY = 'label';
	const INITIAL_STATES_KEY = 'initial_states';
	const INITIAL_STATE_PART_KEY = 'part';
	const INITIAL_STATE_STATE_KEY = 'state';
	const INITIAL_STATE_SETTING_KEY = 'setting';
	const EMPTY_STATES_KEY = 'empty_states';
	const EMPTY_STATE_PART_KEY = 'part';
	const EMPTY_STATE_PROP_KEY = 'prop';

	private string $id;
	private int $version = self::DEFAULT_VERSION;
	private string $title = '';
	private ?string $description = null;
	private ?string $icon = null;
	private ?string $category = null;
	private ?bool $detachable = null;
	private array $template = [];
	private array $general = [];
	private ?array $interactions = null;
	private ?array $style = null;

	/** @var array<string, array{variants: array}> */
	private array $default_styles = [];

	/** @var Style_Section[] */
	private array $style_sections = [];

	/** @var array<string, Prop_Type> */
	private array $settings_schema = [];

	/** @var Atomic_Control_Base[] */
	private array $settings_controls = [];

	/** @var array<int, array{name: string, part: string, label: string}> */
	private array $events = [];

	/** @var array<int, array{part: string, state: string, setting: string}> */
	private array $initial_states = [];

	/** @var array<int, array{part: string, prop: string}> */
	private array $empty_states = [];

	/**
	 * Ids are `<vendor>/<group>/<name>`. The group is `<vendor>/<group>`: `elementor/core` is built into Core,
	 * `elementor/pro` into Pro, and `elementor/site` holds the widgets saved on the site.
	 */
	public static function get_group( string $id ): string {
		return implode( self::ID_SEPARATOR, array_slice( explode( self::ID_SEPARATOR, $id ), 0, 2 ) );
	}

	public static function is_site_group( string $id ): bool {
		return self::GROUP_SITE === self::get_group( $id );
	}

	public static function make( string $id ): self {
		return new self( $id );
	}

	private function __construct( string $id ) {
		$this->id = $id;
	}

	public function version( int $version ): self {
		$this->version = $version;
		return $this;
	}

	public function title( string $title ): self {
		$this->title = $title;
		return $this;
	}

	public function description( string $description ): self {
		$this->description = $description;
		return $this;
	}

	public function icon( string $icon ): self {
		$this->icon = $icon;
		return $this;
	}

	public function category( string $category ): self {
		$this->category = $category;
		return $this;
	}

	public function detachable( bool $detachable ): self {
		$this->detachable = $detachable;
		return $this;
	}

	public function template( array $template ): self {
		$this->template = $template;
		return $this;
	}

	public function general( array $general ): self {
		$this->general = $general;
		return $this;
	}

	/**
	 * @param array{sections?: array<int, array{section: string, fields: array<int, array{label: string, target: array{part: string}}>}>} $interactions
	 */
	public function interactions( array $interactions ): self {
		$this->interactions = $interactions;
		return $this;
	}

	public function style( array $style ): self {
		$this->style = $style;
		return $this;
	}

	public function default_style( string $part, Style_Definition $style ): self {
		$this->default_styles[ $part ] = [
			'variants' => $style->build( $part )['variants'],
		];

		return $this;
	}

	/**
	 * Appends a section to the widget Style tab, after any given through `style()`.
	 */
	public function style_section( Style_Section $section ): self {
		$this->style_sections[] = $section;

		return $this;
	}

	/**
	 * A widget-level setting: behavior configuration stored per copy on the root's widget marker and edited
	 * through a General field targeting `{ setting: $key }`. The control is bound to `$key`.
	 */
	public function setting( string $key, Prop_Type $prop_type, Atomic_Control_Base $control ): self {
		$this->settings_schema[ $key ] = $prop_type;
		$this->settings_controls[] = $control;

		return $this;
	}

	/**
	 * An event the widget's frontend handler fires from the part, which interactions on that part, its ancestors and
	 * its descendants inside the widget can listen to.
	 */
	public function event( string $name, string $part, string $label ): self {
		$this->events[] = [
			self::EVENT_NAME_KEY => $name,
			self::EVENT_PART_KEY => $part,
			self::EVENT_LABEL_KEY => $label,
		];

		return $this;
	}

	/**
	 * The repeated part that starts in a class state (`Style_States`): the item whose position, from 1, matches the
	 * number setting. It's part of the first paint, so it doesn't wait for the widget's handler.
	 */
	public function initial_state( string $part, string $state, string $setting ): self {
		$this->initial_states[] = [
			self::INITIAL_STATE_PART_KEY => $part,
			self::INITIAL_STATE_STATE_KEY => $state,
			self::INITIAL_STATE_SETTING_KEY => $setting,
		];

		return $this;
	}

	/**
	 * The part gets the `e--empty` class state (`Style_States::EMPTY`) while its text prop renders empty, so its styles
	 * can hide it, or close the gap it leaves, without custom CSS. The server adds it, so it's part of the first paint.
	 */
	public function empty_state( string $part, string $prop ): self {
		$this->empty_states[] = [
			self::EMPTY_STATE_PART_KEY => $part,
			self::EMPTY_STATE_PROP_KEY => $prop,
		];

		return $this;
	}

	public function build(): array {
		$definition = [
			'id' => $this->id,
			'version' => $this->version,
			'source' => self::SOURCE_CODE,
			'title' => $this->title,
			'description' => $this->description,
			'icon' => $this->icon,
			'category' => $this->category,
			'detachable' => $this->detachable,
			'template' => $this->template,
			'general' => $this->general,
			'interactions' => $this->interactions,
			'style' => $this->build_style(),
			self::SETTINGS_KEY => $this->build_settings(),
			self::EVENTS_KEY => empty( $this->events ) ? null : $this->events,
			self::INITIAL_STATES_KEY => empty( $this->initial_states ) ? null : $this->initial_states,
			self::EMPTY_STATES_KEY => empty( $this->empty_states ) ? null : $this->empty_states,
		];

		return array_filter( $definition, fn ( $value ) => null !== $value );
	}

	/**
	 * The schema gets dynamic tags the way element schemas do, without the rest of the props-schema filter
	 * (component overrides, promotions), which is about elements.
	 */
	private function build_settings(): ?array {
		if ( empty( $this->settings_schema ) ) {
			return null;
		}

		return [
			self::SETTINGS_SCHEMA_KEY => Dynamic_Prop_Types_Mapping::make()->get_extended_schema( $this->settings_schema ),
			self::SETTINGS_CONTROLS_KEY => $this->settings_controls,
		];
	}

	private function build_style(): ?array {
		if ( empty( $this->default_styles ) && empty( $this->style_sections ) ) {
			return $this->style;
		}

		$style = $this->style ?? [];

		if ( ! empty( $this->default_styles ) ) {
			$style['defaults'] = array_merge( $style['defaults'] ?? [], $this->default_styles );
		}

		if ( ! empty( $this->style_sections ) ) {
			$style[ Style_Sections::SECTIONS_KEY ] = array_merge(
				$style[ Style_Sections::SECTIONS_KEY ] ?? [],
				array_map( fn ( Style_Section $section ) => $section->build(), $this->style_sections )
			);
		}

		return $style;
	}
}
