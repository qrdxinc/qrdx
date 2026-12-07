# frozen_string_literal: true

module Qrdx
  # What every response object shares.
  #
  # Each object the API answers with is a Data class whose members are the API's fields in
  # snake_case (+code.short_link+). +raw+ is the API's own hash, with its camelCase keys and any
  # field this version of the gem doesn't know yet; +[]+ reads it by the API's name.
  module Model
    # Steep skips the parts marked steep:ignore: they build classes and read their constants at
    # run time. Their types are in sig/qrdx.rbs and sig/qrdx/models.rbs.
    # "shortLink" → "short_link", "accuracyM" → "accuracy_m".
    def self.snake(key)
      key.gsub(/([a-z\d])([A-Z])/, '\1_\2').downcase
    end

    # The API's JSON for a value: a model's hash, a list of them, or the value itself.
    def self.api_value(value)
      case value
      when Model then value.raw
      when Array then value.map { |item| api_value(item) }
      else value
      end
    end

    # A value read from the API, as the model +type+ (a list of them when +type+ is +[Model]+).
    def self.convert(type, value)
      case type
      when nil then value
      when Array then value.is_a?(Array) ? value.map { |item| convert(type.first, item) } : value
      else value.nil? ? nil : type.from_api(value)
      end
    end

    # steep:ignore:start
    # A Data class for one of the API's objects. +keys+ are the API's field names; +types+ names
    # the fields that hold another model (+domain: CodeDomain+) or a list of them (+events: [ScanEvent]+).
    def self.define(*keys, **types, &block)
      fields = (keys + types.keys.map(&:to_s)).to_h { |key| [snake(key).to_sym, key] }.freeze
      kinds = types.to_h { |key, type| [snake(key.to_s).to_sym, type] }.freeze
      Data.define(*fields.keys) do
        include Model
        extend ClassMethods

        const_set(:FIELDS, fields)
        const_set(:TYPES, kinds)
        class_eval(&block) if block
      end
    end
    # steep:ignore:end

    # Building an object from the API's JSON.
    module ClassMethods
      # steep:ignore:start
      # The object for +hash+, a JSON object the API answered with.
      def from_api(hash)
        raise DecodeError, "expected a JSON object for #{name}, got #{hash.class}" unless hash.is_a?(Hash)

        values = self::FIELDS.to_h { |field, key| [field, Model.convert(self::TYPES[field], hash[key])] }
        new(**values, raw: hash)
      end
      # steep:ignore:end
    end

    def initialize(raw: nil, **fields)
      @raw = raw
      super(**fields)
    end

    # steep:ignore:start
    # The API's hash for this object, with the API's own keys.
    def raw
      @raw || self.class::FIELDS.to_h { |field, key| [key, Model.api_value(public_send(field))] }
    end

    # A field by the API's name (+code["shortLink"]+), including fields this version has no reader for.
    def [](key)
      raw[key.to_s]
    end

    # Like Data#with, and +raw+ changes with it.
    def with(**changes)
      return self if changes.empty?

      unknown = changes.keys - self.class::FIELDS.keys
      raise ArgumentError, "unknown keywords: #{unknown.map(&:inspect).join(", ")}" unless unknown.empty?

      api = changes.to_h { |field, value| [self.class::FIELDS.fetch(field), Model.api_value(value)] }
      self.class.new(**to_h, **changes, raw: raw.merge(api).freeze)
    end
    # steep:ignore:end
  end
end
