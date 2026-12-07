# frozen_string_literal: true

module Qrdx
  # An image the API drew: its bytes (+data+, a binary String) and their +content_type+,
  # such as +"image/svg+xml"+ or +"image/png"+.
  Image = Data.define(:data, :content_type)

  # An image the API drew.
  class Image
    # The image as text: SVG markup or EPS.
    def text
      data.dup.force_encoding(Encoding::UTF_8)
    end

    # Writes the bytes to +path+.
    def save(path)
      File.binwrite(path, data)
    end

    def inspect
      "#<Qrdx::Image #{content_type}, #{data.bytesize} bytes>"
    end
    alias to_s inspect
  end

  # One page of a list (+limit+ and +offset+), and the list's +total+. Enumerating a page
  # goes over its items; the resources' +each+ methods go over every page.
  class Page
    include Enumerable

    attr_reader :data, :total, :limit, :offset, :raw

    def initialize(data:, total:, limit:, offset:, raw: nil)
      @data = data.freeze
      @total = total
      @limit = limit
      @offset = offset
      @raw = raw
      freeze
    end

    def each(&)
      return enum_for(:each) { data.size } unless block_given?

      data.each(&)
      self
    end

    def size
      data.size
    end

    def empty?
      data.empty?
    end

    # Whether the list has items after this page.
    def more?
      offset + data.size < total
    end

    def inspect
      "#<Qrdx::Page #{data.size} of #{total}, offset #{offset}>"
    end
  end
end
