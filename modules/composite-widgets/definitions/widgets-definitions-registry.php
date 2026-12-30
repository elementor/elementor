<?php

namespace Elementor\Modules\CompositeWidgets\Definitions;

use Elementor\Modules\CompositeWidgets\Definitions\Validation\Definition_Error_Codes;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Stored_Definition_Validator;
use Elementor\Modules\CompositeWidgets\Definitions\Validation\Widget_Definition_Validator;

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

class Widgets_Definitions_Registry {
	const INVALID_DEFINITION_VERSION = '4.5.0';
	const UNKNOWN_DEFINITION_ID = '(unknown)';
	const ARCHIVED_KEY = 'archived';
	const STAGE_KEY = 'stage';
	const STAGE_IN_PROGRESS = 'in_progress';
	const STAGE_PUBLISHED = 'published';

	private Widget_Definition_Validator $validator;
	private Stored_Definition_Validator $stored_definition_validator;
	private Definition_Migrator $migrator;

	/** @var array<string, array> */
	private array $definitions = [];

	/** @var array<string, string> */
	private array $site_rejection_reasons = [];

	/**
	 * Site definitions are registered here, before any code provider runs, through a registrar that
	 * exists only for `$register_site_definitions`: the register hook gets `register()`, which accepts
	 * code definitions only.
	 *
	 * @param Widget_Definition_Validator $validator
	 * @param Definition_Migrator         $migrator
	 * @param callable|null               $register_site_definitions Receives a `Site_Definitions_Registrar`; null when there's no site provider.
	 */
	public function __construct(
		Widget_Definition_Validator $validator,
		Definition_Migrator $migrator,
		?callable $register_site_definitions = null
	) {
		$this->validator = $validator;
		$this->stored_definition_validator = new Stored_Definition_Validator( $validator );
		$this->migrator = $migrator;

		if ( null !== $register_site_definitions ) {
			$register_site_definitions(
				new Site_Definitions_Registrar(
					fn ( array $definition, bool $is_archived, bool $is_in_progress ) => $this->add_site_definition( $definition, $is_archived, $is_in_progress )
				)
			);
		}
	}

	/**
	 * The code provider's entry point: only `source: code` is accepted, so a definition can't opt out of
	 * the global-reference rule by declaring itself a site widget. The `elementor/site` id group belongs to site widgets.
	 * Invalid definitions are dropped with `_doing_it_wrong`, so a broken addon can't break the editor.
	 *
	 * @param Widget_Definition|array $definition
	 */
	public function register( $definition ): bool {
		$data = $definition instanceof Widget_Definition ? $definition->build() : $definition;

		if ( ! is_array( $data ) ) {
			$this->report_invalid( self::UNKNOWN_DEFINITION_ID, Definition_Error_Codes::DEFINITION_INVALID );
			return false;
		}

		$id = $this->get_id( $data );

		if ( Widget_Definition::SOURCE_CODE !== ( $data['source'] ?? Widget_Definition::SOURCE_CODE ) ) {
			$this->report_invalid( $id, 'source: ' . Definition_Error_Codes::DEFINITION_INVALID );
			return false;
		}

		if ( Widget_Definition::is_site_group( $id ) ) {
			$this->report_invalid( $id, 'id: ' . Definition_Error_Codes::DEFINITION_INVALID );
			return false;
		}

		$data['source'] = Widget_Definition::SOURCE_CODE;

		$errors = $this->add( $id, $data, [ $this->validator, 'validate' ] );

		if ( null !== $errors ) {
			$this->report_invalid( $id, $errors );
			return false;
		}

		return true;
	}

	public function register_from_json( string $path ): bool {
		$definition = is_readable( $path ) ? wp_json_file_decode( $path, [ 'associative' => true ] ) : null;

		if ( ! is_array( $definition ) ) {
			$this->report_invalid( $path, Definition_Error_Codes::DEFINITION_INVALID );
			return false;
		}

		return $this->register( $definition );
	}

	public function get( string $id ): ?array {
		return $this->definitions[ $id ] ?? null;
	}

	/**
	 * @return array<string, array>
	 */
	public function all(): array {
		return $this->definitions;
	}

	/**
	 * Null for a registered widget, and for one the site provider never passed.
	 */
	public function get_site_rejection_reason( string $id ): ?string {
		return isset( $this->definitions[ $id ] ) ? null : ( $this->site_rejection_reasons[ $id ] ?? null );
	}

	/**
	 * Only saved site widgets can be in progress: code definitions are always published.
	 */
	public static function get_stage( array $definition ): string {
		return self::STAGE_IN_PROGRESS === ( $definition[ self::STAGE_KEY ] ?? null ) ? self::STAGE_IN_PROGRESS : self::STAGE_PUBLISHED;
	}

	/**
	 * `archived` and `stage` are storage state, not part of the definition: they're set after validation.
	 */
	private function add_site_definition( array $definition, bool $is_archived, bool $is_in_progress ): bool {
		$id = $this->get_id( $definition );

		unset( $definition[ self::ARCHIVED_KEY ], $definition[ self::STAGE_KEY ] );

		if ( ! Widget_Definition::is_site_group( $id ) ) {
			return $this->reject_site_definition( $id, 'id: ' . Definition_Error_Codes::DEFINITION_INVALID );
		}

		$definition['source'] = Widget_Definition::SOURCE_SITE;

		$errors = $this->add( $id, $definition, [ $this->stored_definition_validator, 'validate' ] );

		if ( null !== $errors ) {
			return $this->reject_site_definition( $id, $errors );
		}

		if ( $is_archived ) {
			$this->definitions[ $id ][ self::ARCHIVED_KEY ] = true;
		}

		if ( $is_in_progress ) {
			$this->definitions[ $id ][ self::STAGE_KEY ] = self::STAGE_IN_PROGRESS;
		}

		return true;
	}

	private function reject_site_definition( string $id, string $errors ): bool {
		$this->site_rejection_reasons[ $id ] = $errors;
		$this->report_invalid( $id, $errors );

		return false;
	}

	/**
	 * @return string|null Why the definition wasn't added, or null when it was.
	 */
	private function add( string $id, array $data, callable $validate ): ?string {
		$this->migrator->migrate( $data );

		$result = $validate( $data );

		if ( ! $result->is_valid() ) {
			return $result->errors()->to_string();
		}

		if ( isset( $this->definitions[ $id ] ) ) {
			return 'id: ' . Definition_Error_Codes::DUPLICATE_ID;
		}

		$this->definitions[ $id ] = $result->unwrap();

		return null;
	}

	private function get_id( array $data ): string {
		return is_string( $data['id'] ?? null ) ? $data['id'] : self::UNKNOWN_DEFINITION_ID;
	}

	private function report_invalid( string $id, string $errors ): void {
		_doing_it_wrong(
			esc_html( static::class . '::register' ),
			sprintf( 'Composite widget "%s" was not registered: %s', esc_html( $id ), esc_html( $errors ) ),
			esc_html( self::INVALID_DEFINITION_VERSION )
		);
	}
}
